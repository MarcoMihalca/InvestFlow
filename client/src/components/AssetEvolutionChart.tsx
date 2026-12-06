import { useMemo, useRef } from 'react';
import { Line } from 'react-chartjs-2';
import type { Chart as ChartInstance, ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import { SlidersHorizontal, X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import type { AssetEvolution, Holding } from '../types';
import {
  formatCurrency,
  formatPercent,
  formatQty,
  formatShortDate,
  formatSignedCurrency,
} from '../utils/format';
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
  holdings: Holding[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  assetData: AssetEvolution | null;
  loading: boolean;
  currency: string;
  activeIndicators: IndicatorId[];
  onOpenIndicators: () => void;
  onToggleIndicator: (id: IndicatorId) => void;
}

export function AssetEvolutionChart({
  holdings,
  selectedSymbol,
  onSelectSymbol,
  assetData,
  loading,
  currency,
  activeIndicators,
  onOpenIndicators,
  onToggleIndicator,
}: Props) {
  const { theme, t } = usePreferences();
  const isLight = theme === 'light';
  const chartRef = useRef<ChartInstance<'line'> | null>(null);
  const has = (id: IndicatorId) => activeIndicators.includes(id);

  const markersByDate = useMemo(() => {
    const map = new Map<string, AssetEvolution['markers']>();
    if (!assetData) return map;
    for (const m of assetData.markers) {
      const list = map.get(m.date) || [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [assetData]);

  const dates = useMemo(() => assetData?.series.map((p) => p.date) || [], [assetData]);
  const prices = useMemo(() => assetData?.series.map((p) => p.price) || [], [assetData]);

  const { chartData, buyCount, sellCount, highLow } = useMemo(() => {
    if (!assetData || assetData.series.length === 0) {
      return {
        chartData: { labels: [], datasets: [] } as ChartData<'line'>,
        buyCount: 0,
        sellCount: 0,
        highLow: null,
      };
    }

    const avgCosts = assetData.series.map((p) => p.avgCost);
    const buyPoints: Array<number | null> = [];
    const sellPoints: Array<number | null> = [];
    let buys = 0;
    let sells = 0;

    for (const pt of assetData.series) {
      const trades = markersByDate.get(pt.date) || [];
      const dayBuys = trades.filter((tr) => tr.type === 'BUY');
      const daySells = trades.filter((tr) => tr.type === 'SELL');
      buys += dayBuys.length;
      sells += daySells.length;

      buyPoints.push(
        dayBuys.length > 0
          ? dayBuys.reduce((acc, tr) => acc + tr.price, 0) / dayBuys.length
          : null
      );
      sellPoints.push(
        daySells.length > 0
          ? daySells.reduce((acc, tr) => acc + tr.price, 0) / daySells.length
          : null
      );
    }

    const datasets: ChartData<'line'>['datasets'] = [
      {
        label: `${assetData.symbol}`,
        data: prices,
        borderColor: isLight ? '#0284c7' : '#38bdf8',
        borderWidth: 2.25,
        fill: true,
        tension: 0.2,
        pointRadius: 0,
        pointHoverRadius: 5,
        backgroundColor: (ctx: ScriptableContext<'line'>) => {
          const chart = ctx.chart;
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return 'rgba(56, 189, 248, 0.1)';
          const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
          return grad;
        },
        order: 6,
      },
    ];

    if (has('costline')) {
      datasets.push({
        label: t.avgBuyPrice,
        data: avgCosts,
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        borderDash: [5, 5],
        fill: false,
        stepped: true,
        spanGaps: false,
        pointRadius: 0,
        order: 7,
      });
    }

    if (has('bb20')) {
      const bb = computeBollingerBands(prices, 20, 2);
      datasets.push(
        {
          label: 'Bollinger Upper',
          data: bb.upper,
          borderColor: 'rgba(99, 102, 241, 0.75)',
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
          borderColor: 'rgba(99, 102, 241, 0.75)',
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
        data: computeSMA(prices, 20),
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
        data: computeSMA(prices, 50),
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
        data: computeEMA(prices, 12),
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
        data: computeEMA(prices, 26),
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
        data: computeKalmanFilter(prices),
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
        data: computeWaveletDenoising(prices, 3),
        borderColor: '#f97316',
        borderWidth: 2,
        borderDash: [4, 2],
        fill: false,
        pointRadius: 0,
        tension: 0.15,
        order: 3,
      });
    }

    const hl = findHighLowIndices(prices);
    if (has('highlow') && hl) {
      datasets.push(
        {
          label: 'High',
          data: prices.map((v, i) => (i === hl.highIdx ? v : null)),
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
          data: prices.map((v, i) => (i === hl.lowIdx ? v : null)),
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

    if (has('markers')) {
      datasets.push(
        {
          label: `${t.buy} (▲)`,
          data: buyPoints,
          showLine: false,
          pointStyle: 'triangle',
          pointRadius: 9,
          pointHoverRadius: 12,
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
          pointRadius: 9,
          pointHoverRadius: 12,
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
  }, [assetData, dates, prices, markersByDate, activeIndicators, isLight, t]);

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
              const pt = assetData?.series[idx];
              return pt ? `${assetData?.symbol} • ${formatShortDate(pt.date)}` : '';
            },
            label: () => '',
            afterBody: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = assetData?.series[idx];
              if (!pt) return [];
              const lines = [
                `${t.marketPriceLabel}:  ${formatCurrency(pt.price, currency)}`,
                `${t.qtyHeldLabel}:      ${formatQty(pt.quantityHeld)}`,
              ];
              if (pt.avgCost !== null) {
                lines.push(`${t.avgEntryLabel}: ${formatCurrency(pt.avgCost, currency)}`);
              }

              if (has('highlow') && highLow) {
                if (idx === highLow.highIdx) lines.push(t.periodHigh);
                if (idx === highLow.lowIdx) lines.push(t.periodLow);
              }

              const trades = markersByDate.get(pt.date) || [];
              if (trades.length > 0) {
                lines.push('');
                lines.push(t.executionsOnAsset);
                for (const tr of trades) {
                  const badge =
                    tr.type === 'BUY' ? `▲ ${t.buy.toUpperCase()}` : `▼ ${t.sell.toUpperCase()}`;
                  lines.push(
                    `${badge}: ${formatQty(tr.quantity)} @ ${formatCurrency(tr.price, currency)} (Total: ${formatCurrency(tr.totalAmount, currency)})`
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
            callback: function (_val, idx) {
              const iso = assetData?.series[idx]?.date;
              return iso ? formatShortDate(iso).slice(0, 5) : '';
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
    [assetData, currency, markersByDate, activeIndicators, highLow, isLight, t]
  );

  if (holdings.length === 0) return null;

  const activeBadges = INDICATOR_CATALOG.filter(
    (ind) => activeIndicators.includes(ind.id) && ind.id !== 'markers' && ind.id !== 'costline'
  );

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">{t.assetChartTitle}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t.assetChartHint1}{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-[10px]">
              /
            </kbd>{' '}
            {t.assetChartHint2}
          </p>
        </div>

        <div className="flex items-center gap-2">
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

          <button
            type="button"
            onClick={onOpenIndicators}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 border border-slate-700 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
            {t.indicatorsBtn}
            <kbd className="px-1 rounded bg-slate-900 text-slate-400 font-mono text-[10px] border border-slate-700">
              /
            </kbd>
          </button>
        </div>
      </div>

      {/* Asset pills */}
      <div className="flex flex-wrap gap-2 mb-4">
        {holdings.map((h) => {
          const active = h.symbol === selectedSymbol;
          const pos = h.totalPnl >= 0;
          return (
            <button
              key={h.symbol}
              type="button"
              onClick={() => onSelectSymbol(h.symbol)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-2 cursor-pointer ${
                active
                  ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-sm'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span>{h.symbol}</span>
              {!h.isOpen && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                  {t.closed}
                </span>
              )}
              <span className={pos ? 'text-emerald-400' : 'text-rose-400'}>
                {h.isOpen
                  ? formatPercent(h.unrealizedPnlPct)
                  : formatSignedCurrency(h.realizedPnl, currency)}
              </span>
            </button>
          );
        })}
      </div>

      {assetData && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block">{t.assetLabel}</span>
            <span className="font-semibold text-white truncate block">
              {assetData.symbol} — {assetData.assetName}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">{t.currentPrice}</span>
            <span className="font-semibold text-cyan-300">
              {formatCurrency(assetData.metrics.currentPrice, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">{t.avgBuyPrice}</span>
            <span className="font-semibold text-amber-300">
              {assetData.metrics.avgBuyPrice > 0
                ? formatCurrency(assetData.metrics.avgBuyPrice, currency)
                : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">{t.unrealizedPnl}</span>
            <span
              className={`font-semibold ${
                assetData.metrics.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatSignedCurrency(assetData.metrics.unrealizedPnl, currency)} (
              {formatPercent(assetData.metrics.unrealizedPnlPct)})
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">{t.realizedPnl}</span>
            <span
              className={`font-semibold ${
                assetData.metrics.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatSignedCurrency(assetData.metrics.realizedPnl, currency)}
            </span>
          </div>
        </div>
      )}

      {/* Legend + active indicator chips */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-sky-400 rounded-full" /> {t.historicalPrice}
        </span>
        {has('costline') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-amber-400" /> {t.avgBuyPrice}
          </span>
        )}
        {has('markers') && (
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

      {loading ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-400">
          {t.loadingAssetChart}
        </div>
      ) : assetData && assetData.series.length > 0 ? (
        <>
          <div className="h-64 sm:h-72 w-full cursor-grab active:cursor-grabbing">
            <Line ref={chartRef} data={chartData} options={options} />
          </div>
          <OscillatorPanels
            dates={dates}
            values={prices}
            showRSI={has('rsi14')}
            showMACD={has('macd')}
            titlePrefix={assetData.symbol}
          />
        </>
      ) : (
        <div className="h-64 flex items-center justify-center text-sm text-slate-500">
          {t.selectAssetHint}
        </div>
      )}
    </div>
  );
}
