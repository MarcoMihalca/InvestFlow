import { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import type { ChartData, ChartOptions } from 'chart.js';
import type { AllocationItem } from '../types';
import { formatCurrency } from '../utils/format';
import { usePreferences } from '../context/PreferencesContext';

interface Props {
  allocation: AllocationItem[];
  currency: string;
  onSelectSymbol: (symbol: string) => void;
}

const COLORS = [
  '#10b981',
  '#38bdf8',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
  '#f97316',
  '#84cc16',
  '#06b6d4',
];

export function AllocationChart({ allocation, currency, onSelectSymbol }: Props) {
  const { theme, t } = usePreferences();
  const isLight = theme === 'light';

  const data: ChartData<'doughnut'> = useMemo(
    () => ({
      labels: allocation.map((a) => a.symbol),
      datasets: [
        {
          data: allocation.map((a) => a.value),
          backgroundColor: allocation.map((_, i) => COLORS[i % COLORS.length]),
          borderColor: isLight ? '#ffffff' : '#0f172a',
          borderWidth: 2,
          hoverOffset: 6,
        },
      ],
    }),
    [allocation, isLight]
  );

  const options: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isLight ? 'rgba(255, 255, 255, 0.97)' : 'rgba(15, 23, 42, 0.96)',
          titleColor: isLight ? '#0f172a' : '#f8fafc',
          bodyColor: isLight ? '#334155' : '#cbd5e1',
          borderColor: isLight ? '#cbd5e1' : '#334155',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const item = allocation[ctx.dataIndex];
              if (!item) return '';
              return ` ${item.symbol}: ${formatCurrency(item.value, currency)} (${item.percentage.toFixed(1)}%)`;
            },
          },
        },
      },
    }),
    [allocation, currency, isLight]
  );

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-col">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-white">{t.allocationTitle}</h2>
        <p className="text-xs text-slate-400 mt-0.5">{t.allocationDesc}</p>
      </div>

      {allocation.length === 0 ? (
        <div className="flex-1 min-h-60 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl">
          {t.noActivePositions}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="h-48 w-full relative">
            <Doughnut data={data} options={options} />
          </div>

          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {allocation.map((item, idx) => (
              <button
                key={item.symbol}
                type="button"
                onClick={() => onSelectSymbol(item.symbol)}
                className="w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg hover:bg-slate-800/70 transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  />
                  <span className="font-semibold text-white">{item.symbol}</span>
                  <span className="text-slate-400 truncate">{item.assetName}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 ml-2">
                  <span className="text-slate-300 font-medium">
                    {formatCurrency(item.value, currency)}
                  </span>
                  <span className="text-slate-400 w-11 text-right">
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
