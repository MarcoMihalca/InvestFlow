import { useMemo, useRef, useState } from 'react';
import { Line } from 'react-chartjs-2';
import type { Chart as ChartInstance, ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import { SlidersHorizontal, X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import type { EvolutionPoint, RangeOption, TradeMarker } from '../types';
import { formatCurrency, formatQty, formatShortDate, formatSignedCurrency } from '../utils/format';
import {
  INDICATOR_CATALOG,
  computeBollingerBands,
  computeEMA,
  computeKalmanFilter,
  computeSMA,
  computeWaveletDenoising,
  findHighLowIndices,
  type IndicatorId,
} from '../utils/indicators';
import { OscillatorPanels } from './OscillatorPanels';
import { usePreferences } from '../context/PreferencesContext';

interface Props {
  evolution: EvolutionPoint[];
  markers: TradeMarker[];
  currency: string;
  isDemo: boolean;
  range: RangeOption;
  onRangeChange: (r: RangeOption) => void;
  activeIndicators: IndicatorId[];
  onOpenIndicators: () => void;
  onToggleIndicator: (id: IndicatorId) => void;
}

const RANGE_KEYS: RangeOption[] = ['1M', '3M', '6M', '1Y', 'ALL'];

export function PortfolioEvolutionChart({
  evolution,
  markers,
  currency,
  isDemo,
  range,
  onRangeChange,
  activeIndicators,
  onOpenIndicators,
  onToggleIndicator,
}: Props) {
  const { theme, t } = usePreferences();
  const isLight = theme === 'light';
  const chartRef = useRef<ChartInstance<'line'> | null>(null);

  const [metricMode, setMetricMode] = useState<'assets' | 'equity'>('assets');
  const effectiveMode = isDemo ? metricMode : 'assets';

  const has = (id: IndicatorId) => activeIndicators.includes(id);
  const showInvested = has('costline');
  const showMarkers = has('markers');

  const markersByDate = useMemo(() => {
    const map = new Map<string, TradeMarker[]>();
    for (const m of markers) {
      const list = map.get(m.date) || [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [markers]);

  const dates = useMemo(() => evolution.map((p) => p.date), [evolution]);
  const primarySeries = useMemo(
    () => evolution.map((p) => (effectiveMode === 'equity' ? p.totalEquity : p.totalValue)),
    [evolution, effectiveMode]
  );

  const { chartData, buyCount, sellCount, highLow } = useMemo(() => {
    const invested = evolution.map((p) => p.totalInvested);

    const buyPoints: Array<number | null> = [];
    const sellPoints: Array<number | null> = [];
    let buys = 0;
    let sells = 0;

    for (let i = 0; i < evolution.length; i++) {
      const pt = evolution[i];
      const yVal = primarySeries[i];
      const dayTrades = markersByDate.get(pt.date) || [];
      const hasBuy = dayTrades.some((t) => t.type === 'BUY');
      const hasSell = dayTrades.some((t) => t.type === 'SELL');
      if (hasBuy) buys += dayTrades.filter((t) => t.type === 'BUY').length;
      if (hasSell) sells += dayTrades.filter((t) => t.type === 'SELL').length;

      buyPoints.push(hasBuy ? yVal : null);
      sellPoints.push(hasSell ? yVal : null);
    }

    const lineColor = effectiveMode === 'equity' ? '#f59e0b' : '#10b981';

    const datasets: ChartData<'line'>['datasets'] = [
      {
        label: effectiveMode === 'equity' ? t.totalAccountLegend : t.portfolioValueLegend,
        data: primarySeries,
        borderColor: lineColor,
        borderWidth: 2.5,
        fill: true,
        tension: 0.25,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: lineColor,
        backgroundColor: (ctx: ScriptableContext<'line'>) => {
          const chart = ctx.chart;
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return 'rgba(16, 185, 129, 0.12)';
          const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          if (effectiveMode === 'equity') {
            grad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
            grad.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
          } else {
            grad.addColorStop(0, 'rgba(16, 185, 129, 0.24)');
            grad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
          }
          return grad;
        },
        order: 6,
      },
    ];

    if (showInvested && effectiveMode === 'assets') {
      datasets.push({
        label: t.investedLegend,
        data: invested,
        borderColor: '#64748b',
        borderWidth: 1.75,
        borderDash: [6, 4],
        fill: false,
        tension: 0.1,
        pointRadius: 0,
        pointHoverRadius: 4,
        order: 7,
      });
    }

    if (has('bb20')) {
      const bb = computeBollingerBands(primarySeries, 20, 2);
      datasets.push(
        {
          label: 'Bollinger Upper',
          data: bb.upper,
          borderColor: 'rgba(99, 102, 241, 0.7)',
          borderWidth: 1.25,
          borderDash: [3, 3],
          fill: false,
          pointRadius: 0,
          tension: 0.2,
          order: 5,
        },
        {
          label: 'Bollinger Lower',
          data: bb.lower,
          borderColor: 'rgba(99, 102, 241, 0.7)',
          borderWidth: 1.25,
          borderDash: [3, 3],
          backgroundColor: 'rgba(99, 102, 241, 0.09)',
          fill: '-1',
          pointRadius: 0,
          tension: 0.2,
          order: 5,
        }
      );
    }

    if (has('sma20')) {
      datasets.push({
        label: 'SMA 20',
        data: computeSMA(primarySeries, 20),
        borderColor: '#f59e0b',
        borderWidth: 1.6,
        fill: false,
        pointRadius: 0,
        tension: 0.2,
        order: 4,
      });
    }

    if (has('sma50')) {
      datasets.push({
        label: 'SMA 50',
        data: computeSMA(primarySeries, 50),
        borderColor: '#a855f7',
        borderWidth: 1.6,
        fill: false,
        pointRadius: 0,
        tension: 0.2,
        order: 4,
      });
    }

    if (has('ema12')) {
      datasets.push({
        label: 'EMA 12',
        data: computeEMA(primarySeries, 12),
        borderColor: '#06b6d4',
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
        tension: 0.2,
        order: 4,
      });
    }

    if (has('ema26')) {
      datasets.push({
        label: 'EMA 26',
        data: computeEMA(primarySeries, 26),
        borderColor: '#ec4899',
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
        tension: 0.2,
        order: 4,
      });
    }

    if (has('kalman')) {
      datasets.push({
        label: 'Kalman Filter',
        data: computeKalmanFilter(primarySeries),
        borderColor: '#22c55e',
        borderWidth: 2,
        fill: false,
        pointRadius: 0,
        tension: 0.15,
        order: 3,
      });
    }

    if (has('wavelet')) {
      datasets.push({
        label: 'Wavelet (DWT)',
        data: computeWaveletDenoising(primarySeries, 3),
        borderColor: '#f97316',
        borderWidth: 2,
        borderDash: [4, 2],
        fill: false,
        pointRadius: 0,
        tension: 0.15,
        order: 3,
      });
    }

    const hl = findHighLowIndices(primarySeries);
    if (has('highlow') && hl) {
      datasets.push(
        {
          label: 'High',
          data: primarySeries.map((v, idx) => (idx === hl.highIdx ? v : null)),
          showLine: false,
          pointStyle: 'rectRot',
          pointRadius: 7,
          pointBackgroundColor: '#facc15',
          pointBorderColor: '#422006',
          pointBorderWidth: 2,
          order: 2,
        },
        {
          label: 'Low',
          data: primarySeries.map((v, idx) => (idx === hl.lowIdx ? v : null)),
          showLine: false,
          pointStyle: 'rectRot',
          pointRadius: 7,
          pointBackgroundColor: '#fb923c',
          pointBorderColor: '#431407',
          pointBorderWidth: 2,
          order: 2,
        }
      );
    }

    if (showMarkers) {
      datasets.push(
        {
          label: `${t.buy} (▲)`,
          data: buyPoints,
          showLine: false,
          pointStyle: 'triangle',
          pointRadius: 8,
          pointHoverRadius: 11,
          pointBackgroundColor: '#10b981',
          pointBorderColor: isLight ? '#ffffff' : '#022c22',
          pointBorderWidth: 2,
          order: 1,
        },
        {
          label: `${t.sell} (▼)`,
          data: sellPoints,
          showLine: false,
          pointStyle: 'triangle',
          pointRotation: 180,
          pointRadius: 8,
          pointHoverRadius: 11,
          pointBackgroundColor: '#f43f5e',
          pointBorderColor: isLight ? '#ffffff' : '#4c0519',
          pointBorderWidth: 2,
          order: 1,
        }
      );
    }

    return {
      chartData: { labels: dates, datasets } as ChartData<'line'>,
      buyCount: buys,
      sellCount: sells,
      highLow: hl,
    };
  }, [evolution, dates, primarySeries, markersByDate, showInvested, showMarkers, effectiveMode, activeIndicators, isLight, t]);

  const options: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        zoom: {
          pan: {
            enabled: true,
            mode: 'x',
          },
          zoom: {
            wheel: { enabled: true },
            pinch: { enabled: true },
            mode: 'x',
          },
        },
        tooltip: {
          backgroundColor: isLight ? 'rgba(255, 255, 255, 0.97)' : 'rgba(15, 23, 42, 0.96)',
          titleColor: isLight ? '#0f172a' : '#f8fafc',
          bodyColor: isLight ? '#334155' : '#cbd5e1',
          borderColor: isLight ? '#cbd5e1' : '#334155',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = evolution[idx];
              return pt ? `${t.dateLabel}: ${formatShortDate(pt.date)}` : '';
            },
            label: () => '',
            afterBody: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = evolution[idx];
              if (!pt) return [];
              const lines = [
                `${t.kpiAssetValue}:     ${formatCurrency(pt.totalValue, currency)}`,
                `${t.kpiInvested}:   ${formatCurrency(pt.totalInvested, currency)}`,
              ];
              if (isDemo) {
                lines.push(`${t.cashAvailableTooltip}:    ${formatCurrency(pt.cashBalance, currency)}`);
                lines.push(`${t.totalAccount}:    ${formatCurrency(pt.totalEquity, currency)}`);
              }
              lines.push(
                `${t.unrealizedPnl}:  ${formatSignedCurrency(pt.unrealizedPnl, currency)} (${pt.returnPct >= 0 ? '+' : ''}${pt.returnPct.toFixed(2)}%)`
              );
              if (pt.realizedPnl !== 0) {
                lines.push(`${t.realizedPnl}:    ${formatSignedCurrency(pt.realizedPnl, currency)}`);
              }

              if (has('highlow') && highLow) {
                if (idx === highLow.highIdx) lines.push(t.periodHigh);
                if (idx === highLow.lowIdx) lines.push(t.periodLow);
              }

              const dayTrades = markersByDate.get(pt.date) || [];
              if (dayTrades.length > 0) {
                lines.push('');
                lines.push(t.tradesOnDay);
                for (const tr of dayTrades) {
                  const badge =
                    tr.type === 'BUY' ? `▲ ${t.buy.toUpperCase()}` : `▼ ${t.sell.toUpperCase()}`;
                  lines.push(
                    `${badge} ${tr.symbol}: ${formatQty(tr.quantity)} @ ${formatCurrency(tr.price, currency)} (${formatCurrency(tr.totalAmount, currency)})`
                  );
                  if (tr.notes) lines.push(`   ${t.noteLabel}: ${tr.notes}`);
                }
              }
              return lines;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { color: isLight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(51, 65, 85, 0.25)' },
          ticks: {
            color: isLight ? '#64748b' : '#94a3b8',
            maxTicksLimit: 8,
            callback: function (_value, index) {
              const iso = evolution[index]?.date;
              if (!iso) return '';
              return formatShortDate(iso).slice(0, 5);
            },
          },
        },
        y: {
          grid: { color: isLight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(51, 65, 85, 0.25)' },
          ticks: {
            color: isLight ? '#64748b' : '#94a3b8',
            callback: (val) => formatCurrency(Number(val), currency),
          },
        },
      },
    }),
    [evolution, currency, isDemo, markersByDate, activeIndicators, highLow, isLight, t]
  );

  const activeBadges = INDICATOR_CATALOG.filter(
    (ind) => activeIndicators.includes(ind.id) && ind.id !== 'markers' && ind.id !== 'costline'
  );

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-base font-semibold text-white">{t.portfolioChartTitle}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t.pressSlashHint1}{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-[10px]">
              /
            </kbd>{' '}
            {t.pressSlashHint2}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDemo && (
            <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMetricMode('assets')}
                className={`px-2 py-1 rounded-md font-medium transition cursor-pointer ${
                  metricMode === 'assets' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'
                }`}
              >
                {t.assetsToggle}
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('equity')}
                className={`px-2 py-1 rounded-md font-medium transition cursor-pointer ${
                  metricMode === 'equity' ? 'bg-slate-800 text-amber-300' : 'text-slate-400'
                }`}
              >
                {t.assetsCashToggle}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenIndicators}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.indicatorsBtn}</span>
            <kbd className="px-1 rounded bg-slate-900 text-slate-400 font-mono text-[10px] border border-slate-700">
              /
            </kbd>
          </button>

          <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              title="Zoom In"
              onClick={() => chartRef.current?.zoom(1.25)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Zoom Out"
              onClick={() => chartRef.current?.zoom(0.8)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Reset Zoom"
              onClick={() => chartRef.current?.resetZoom()}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            {RANGE_KEYS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  chartRef.current?.resetZoom();
                  onRangeChange(r);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                  range === r ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.ranges[r]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend + active indicator chips */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3 h-0.5 rounded-full ${
              effectiveMode === 'equity' ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />{' '}
          {effectiveMode === 'equity' ? t.totalAccountLegend : t.portfolioValueLegend}
        </span>
        {showInvested && effectiveMode === 'assets' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-slate-400" /> {t.investedLegend}
          </span>
        )}
        {showMarkers && (
          <>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              ▲ {t.buy} ({buyCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              ▼ {t.sell} ({sellCount})
            </span>
          </>
        )}

        {activeBadges.map((ind) => (
          <button
            key={ind.id}
            type="button"
            onClick={() => onToggleIndicator(ind.id)}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-950 border border-slate-700/80 text-[11px] text-slate-200 hover:border-rose-500/50 transition cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ind.color }} />
            <span>{ind.shortName}</span>
            <X className="w-3 h-3 text-slate-500" />
          </button>
        ))}
      </div>

      {evolution.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl">
          {t.portfolioEmptyChart}
        </div>
      ) : (
        <>
          <div className="h-72 sm:h-80 w-full cursor-grab active:cursor-grabbing">
            <Line ref={chartRef} data={chartData} options={options} />
          </div>
          <OscillatorPanels
            dates={dates}
            values={primarySeries}
            showRSI={has('rsi14')}
            showMACD={has('macd')}
            titlePrefix={t.portfolioPrefix}
          />
        </>
      )}
    </div>
  );
}
