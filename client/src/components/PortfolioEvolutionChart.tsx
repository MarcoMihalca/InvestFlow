import { useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import type { EvolutionPoint, RangeOption, TradeMarker } from '../types';
import { formatCurrency, formatQty, formatShortDate, formatSignedCurrency } from '../utils/format';

interface Props {
  evolution: EvolutionPoint[];
  markers: TradeMarker[];
  currency: string;
  isDemo: boolean;
  range: RangeOption;
  onRangeChange: (r: RangeOption) => void;
}

const RANGES: Array<{ value: RangeOption; label: string }> = [
  { value: '1M', label: '1L' },
  { value: '3M', label: '3L' },
  { value: '6M', label: '6L' },
  { value: '1Y', label: '1A' },
  { value: 'ALL', label: 'TOT' },
];

export function PortfolioEvolutionChart({
  evolution,
  markers,
  currency,
  isDemo,
  range,
  onRangeChange,
}: Props) {
  const [showInvested, setShowInvested] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [metricMode, setMetricMode] = useState<'assets' | 'equity'>('assets');

  const effectiveMode = isDemo ? metricMode : 'assets';

  const markersByDate = useMemo(() => {
    const map = new Map<string, TradeMarker[]>();
    for (const m of markers) {
      const list = map.get(m.date) || [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [markers]);

  const { chartData, buyCount, sellCount } = useMemo(() => {
    const labels = evolution.map((p) => p.date);
    const primarySeries = evolution.map((p) =>
      effectiveMode === 'equity' ? p.totalEquity : p.totalValue
    );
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
        label:
          effectiveMode === 'equity'
            ? 'Valoare Totală Cont (Active + Cash)'
            : 'Valoare Active Portofoliu',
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
            grad.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
            grad.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
          } else {
            grad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
            grad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
          }
          return grad;
        },
        order: 3,
      },
    ];

    if (showInvested && effectiveMode === 'assets') {
      datasets.push({
        label: 'Capital Investit',
        data: invested,
        borderColor: '#64748b',
        borderWidth: 1.75,
        borderDash: [6, 4],
        fill: false,
        tension: 0.1,
        pointRadius: 0,
        pointHoverRadius: 4,
        order: 4,
      });
    }

    if (showMarkers) {
      datasets.push(
        {
          label: 'Cumpărare (▲)',
          data: buyPoints,
          showLine: false,
          pointStyle: 'triangle',
          pointRadius: 8,
          pointHoverRadius: 11,
          pointBackgroundColor: '#10b981',
          pointBorderColor: '#022c22',
          pointBorderWidth: 2,
          order: 1,
        },
        {
          label: 'Vânzare (▼)',
          data: sellPoints,
          showLine: false,
          pointStyle: 'triangle',
          pointRotation: 180,
          pointRadius: 8,
          pointHoverRadius: 11,
          pointBackgroundColor: '#f43f5e',
          pointBorderColor: '#4c0519',
          pointBorderWidth: 2,
          order: 2,
        }
      );
    }

    return {
      chartData: { labels, datasets } as ChartData<'line'>,
      buyCount: buys,
      sellCount: sells,
    };
  }, [evolution, markersByDate, showInvested, showMarkers, effectiveMode]);

  const options: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.96)',
          titleColor: '#f8fafc',
          bodyColor: '#cbd5e1',
          borderColor: '#334155',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = evolution[idx];
              return pt ? `Data: ${formatShortDate(pt.date)}` : '';
            },
            label: () => '',
            afterBody: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = evolution[idx];
              if (!pt) return [];
              const lines = [
                `Valoare active:     ${formatCurrency(pt.totalValue, currency)}`,
                `Capital investit:   ${formatCurrency(pt.totalInvested, currency)}`,
              ];
              if (isDemo) {
                lines.push(`Cash disponibil:    ${formatCurrency(pt.cashBalance, currency)}`);
                lines.push(`Total cont demo:    ${formatCurrency(pt.totalEquity, currency)}`);
              }
              lines.push(
                `Profit nerealizat:  ${formatSignedCurrency(pt.unrealizedPnl, currency)} (${pt.returnPct >= 0 ? '+' : ''}${pt.returnPct.toFixed(2)}%)`
              );
              if (pt.realizedPnl !== 0) {
                lines.push(`Profit realizat:    ${formatSignedCurrency(pt.realizedPnl, currency)}`);
              }

              const dayTrades = markersByDate.get(pt.date) || [];
              if (dayTrades.length > 0) {
                lines.push('');
                lines.push('── Tranzacții în această zi ──');
                for (const t of dayTrades) {
                  const badge = t.type === 'BUY' ? '▲ CUMPĂRARE' : '▼ VÂNZARE';
                  lines.push(
                    `${badge} ${t.symbol}: ${formatQty(t.quantity)} buc @ ${formatCurrency(t.price, currency)} (${formatCurrency(t.totalAmount, currency)})`
                  );
                  if (t.notes) {
                    lines.push(`   Notă: ${t.notes}`);
                  }
                }
              }
              return lines;
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            color: 'rgba(51, 65, 85, 0.25)',
          },
          ticks: {
            color: '#94a3b8',
            maxTicksLimit: 8,
            callback: function (_value, index) {
              const iso = evolution[index]?.date;
              if (!iso) return '';
              return formatShortDate(iso).slice(0, 5);
            },
          },
        },
        y: {
          grid: {
            color: 'rgba(51, 65, 85, 0.25)',
          },
          ticks: {
            color: '#94a3b8',
            callback: (val) => formatCurrency(Number(val), currency),
          },
        },
      },
    }),
    [evolution, currency, isDemo, markersByDate]
  );

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Evoluție Portofoliu &amp; Marcaje Tranzacții
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Valoarea zilnică cu marcaje vizuale de cumpărare și vânzare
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
                Active
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('equity')}
                className={`px-2 py-1 rounded-md font-medium transition cursor-pointer ${
                  metricMode === 'equity' ? 'bg-slate-800 text-amber-300' : 'text-slate-400'
                }`}
              >
                Active + Cash
              </button>
            </div>
          )}

          {effectiveMode === 'assets' && (
            <button
              type="button"
              onClick={() => setShowInvested((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                showInvested
                  ? 'bg-slate-800 border-slate-600 text-slate-200'
                  : 'bg-slate-950 border-slate-800 text-slate-500'
              }`}
            >
              Capital investit
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMarkers((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
              showMarkers
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-500'
            }`}
          >
            Marcaje ▲/▼
          </button>

          <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => onRangeChange(r.value)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                  range === r.value
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend bar */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3 h-0.5 rounded-full ${
              effectiveMode === 'equity' ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />{' '}
          {effectiveMode === 'equity' ? 'Total cont (Active + Cash)' : 'Valoare active'}
        </span>
        {showInvested && effectiveMode === 'assets' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-slate-400" /> Capital investit
          </span>
        )}
        {showMarkers && (
          <>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="text-[11px] leading-none">▲</span> Cumpărare ({buyCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="text-[11px] leading-none">▼</span> Vânzare ({sellCount})
            </span>
          </>
        )}
      </div>

      {evolution.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl">
          Adaugă prima tranzacție pentru a vizualiza evoluția grafică a portofoliului.
        </div>
      ) : (
        <div className="h-72 sm:h-80 w-full">
          <Line data={chartData} options={options} />
        </div>
      )}
    </div>
  );
}
