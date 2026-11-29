import { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import { PencilLine } from 'lucide-react';
import type { AssetEvolution, Holding } from '../types';
import {
  formatCurrency,
  formatPercent,
  formatQty,
  formatShortDate,
  formatSignedCurrency,
} from '../utils/format';

interface Props {
  holdings: Holding[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  assetData: AssetEvolution | null;
  loading: boolean;
  currency: string;
  onEditPrice: (symbol: string, currentPrice: number) => void;
}

export function AssetEvolutionChart({
  holdings,
  selectedSymbol,
  onSelectSymbol,
  assetData,
  loading,
  currency,
  onEditPrice,
}: Props) {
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

  const { chartData, buyCount, sellCount } = useMemo(() => {
    if (!assetData || assetData.series.length === 0) {
      return {
        chartData: { labels: [], datasets: [] } as ChartData<'line'>,
        buyCount: 0,
        sellCount: 0,
      };
    }

    const labels = assetData.series.map((p) => p.date);
    const prices = assetData.series.map((p) => p.price);
    const avgCosts = assetData.series.map((p) => p.avgCost);

    const buyPoints: Array<number | null> = [];
    const sellPoints: Array<number | null> = [];
    let buys = 0;
    let sells = 0;

    for (const pt of assetData.series) {
      const trades = markersByDate.get(pt.date) || [];
      const dayBuys = trades.filter((t) => t.type === 'BUY');
      const daySells = trades.filter((t) => t.type === 'SELL');
      buys += dayBuys.length;
      sells += daySells.length;

      // Plot marker at the exact execution price on that trade date!
      buyPoints.push(
        dayBuys.length > 0
          ? dayBuys.reduce((acc, t) => acc + t.price, 0) / dayBuys.length
          : null
      );
      sellPoints.push(
        daySells.length > 0
          ? daySells.reduce((acc, t) => acc + t.price, 0) / daySells.length
          : null
      );
    }

    const datasets: ChartData<'line'>['datasets'] = [
      {
        label: `Preț ${assetData.symbol}`,
        data: prices,
        borderColor: '#38bdf8',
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
        order: 3,
      },
      {
        label: 'Preț mediu achiziție',
        data: avgCosts,
        borderColor: '#fbbf24',
        borderWidth: 1.5,
        borderDash: [5, 5],
        fill: false,
        stepped: true,
        spanGaps: false,
        pointRadius: 0,
        order: 4,
      },
      {
        label: 'Cumpărare (▲)',
        data: buyPoints,
        showLine: false,
        pointStyle: 'triangle',
        pointRadius: 9,
        pointHoverRadius: 12,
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
        pointRadius: 9,
        pointHoverRadius: 12,
        pointBackgroundColor: '#f43f5e',
        pointBorderColor: '#4c0519',
        pointBorderWidth: 2,
        order: 2,
      },
    ];

    return {
      chartData: { labels, datasets } as ChartData<'line'>,
      buyCount: buys,
      sellCount: sells,
    };
  }, [assetData, markersByDate]);

  const options: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: { display: false },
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
              const pt = assetData?.series[idx];
              return pt ? `${assetData?.symbol} • ${formatShortDate(pt.date)}` : '';
            },
            label: () => '',
            afterBody: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = assetData?.series[idx];
              if (!pt) return [];
              const lines = [
                `Preț piață:         ${formatCurrency(pt.price, currency)}`,
                `Cantitate deținută: ${formatQty(pt.quantityHeld)}`,
              ];
              if (pt.avgCost !== null) {
                lines.push(`Preț mediu intrare: ${formatCurrency(pt.avgCost, currency)}`);
              }

              const trades = markersByDate.get(pt.date) || [];
              if (trades.length > 0) {
                lines.push('');
                lines.push('── Execuții pe acest activ ──');
                for (const t of trades) {
                  const badge = t.type === 'BUY' ? '▲ CUMPĂRARE' : '▼ VÂNZARE';
                  lines.push(
                    `${badge}: ${formatQty(t.quantity)} buc @ ${formatCurrency(t.price, currency)} (Total: ${formatCurrency(t.totalAmount, currency)})`
                  );
                  if (t.notes) lines.push(`   Notă: ${t.notes}`);
                }
              }
              return lines;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { color: 'rgba(51, 65, 85, 0.25)' },
          ticks: {
            color: '#94a3b8',
            maxTicksLimit: 8,
            callback: function (_val, idx) {
              const iso = assetData?.series[idx]?.date;
              return iso ? formatShortDate(iso).slice(0, 5) : '';
            },
          },
        },
        y: {
          grid: { color: 'rgba(51, 65, 85, 0.25)' },
          ticks: {
            color: '#94a3b8',
            callback: (val) => formatCurrency(Number(val), currency),
          },
        },
      },
    }),
    [assetData, currency, markersByDate]
  );

  if (holdings.length === 0) return null;

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Evoluție pe Activ Individual &amp; Puncte Intrare / Ieșire
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Selectează un activ pentru a vedea prețul istoric, prețul mediu și exact unde ai
            cumpărat sau vândut
          </p>
        </div>

        {assetData && (
          <button
            type="button"
            onClick={() => onEditPrice(assetData.symbol, assetData.metrics.currentPrice)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition cursor-pointer"
          >
            <PencilLine className="w-3.5 h-3.5 text-cyan-400" />
            Actualizează preț {assetData.symbol}
          </button>
        )}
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
                  Închis
                </span>
              )}
              <span className={pos ? 'text-emerald-400' : 'text-rose-400'}>
                {h.isOpen ? formatPercent(h.unrealizedPnlPct) : formatSignedCurrency(h.realizedPnl, currency)}
              </span>
            </button>
          );
        })}
      </div>

      {assetData && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block">Activ</span>
            <span className="font-semibold text-white truncate block">
              {assetData.symbol} — {assetData.assetName}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Preț curent</span>
            <span className="font-semibold text-cyan-300">
              {formatCurrency(assetData.metrics.currentPrice, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Preț mediu achiziție</span>
            <span className="font-semibold text-amber-300">
              {assetData.metrics.avgBuyPrice > 0
                ? formatCurrency(assetData.metrics.avgBuyPrice, currency)
                : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">P&amp;L Nerealizat</span>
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
            <span className="text-slate-400 block">P&amp;L Realizat</span>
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

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-sky-400 rounded-full" /> Preț istoric
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-amber-400" /> Preț mediu
          achiziție
        </span>
        <span className="inline-flex items-center gap-1.5 text-emerald-300">
          ▲ Cumpărare ({buyCount})
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-300">
          ▼ Vânzare ({sellCount})
        </span>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-400">
          Se încarcă graficul activului...
        </div>
      ) : assetData && assetData.series.length > 0 ? (
        <div className="h-64 sm:h-72 w-full">
          <Line data={chartData} options={options} />
        </div>
      ) : (
        <div className="h-64 flex items-center justify-center text-sm text-slate-500">
          Selectează un activ pentru a vizualiza evoluția.
        </div>
      )}
    </div>
  );
}
