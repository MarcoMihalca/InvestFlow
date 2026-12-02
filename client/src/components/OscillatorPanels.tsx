import { useMemo } from 'react';
import { Chart, Line } from 'react-chartjs-2';
import type { ChartData, ChartOptions } from 'chart.js';
import { computeMACD, computeRSI } from '../utils/indicators';
import { formatShortDate } from '../utils/format';
import { usePreferences } from '../context/PreferencesContext';

interface Props {
  dates: string[];
  values: number[];
  showRSI: boolean;
  showMACD: boolean;
  titlePrefix?: string;
}

export function OscillatorPanels({ dates, values, showRSI, showMACD, titlePrefix }: Props) {
  const { theme, t } = usePreferences();
  const isLight = theme === 'light';

  const rsiValues = useMemo(() => (showRSI ? computeRSI(values, 14) : []), [values, showRSI]);
  const macdCalc = useMemo(
    () => (showMACD ? computeMACD(values, 12, 26, 9) : null),
    [values, showMACD]
  );

  if (!showRSI && !showMACD) return null;
  if (dates.length < 5) return null;

  const gridColor = isLight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(51, 65, 85, 0.2)';
  const tickColor = isLight ? '#64748b' : '#64748b';
  const tooltipBg = isLight ? 'rgba(255, 255, 255, 0.97)' : 'rgba(15, 23, 42, 0.95)';
  const tooltipTitle = isLight ? '#0f172a' : '#f8fafc';
  const tooltipBody = isLight ? '#334155' : '#cbd5e1';
  const tooltipBorder = isLight ? '#cbd5e1' : '#334155';

  const latestRsi = [...rsiValues].reverse().find((v) => v !== null) ?? null;

  const rsiData: ChartData<'line'> = {
    labels: dates,
    datasets: [
      {
        label: 'RSI (14)',
        data: rsiValues,
        borderColor: isLight ? '#9333ea' : '#c084fc',
        borderWidth: 2,
        tension: 0.2,
        pointRadius: 0,
        pointHoverRadius: 4,
      },
      {
        label: `${t.overbought} (70)`,
        data: dates.map(() => 70),
        borderColor: 'rgba(244, 63, 94, 0.5)',
        borderWidth: 1,
        borderDash: [4, 4],
        pointRadius: 0,
      },
      {
        label: `${t.oversold} (30)`,
        data: dates.map(() => 30),
        borderColor: 'rgba(16, 185, 129, 0.5)',
        borderWidth: 1,
        borderDash: [4, 4],
        pointRadius: 0,
      },
    ],
  };

  const rsiOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: tooltipBg,
        titleColor: tooltipTitle,
        bodyColor: tooltipBody,
        borderColor: tooltipBorder,
        borderWidth: 1,
        padding: 8,
        callbacks: {
          title: (items) => {
            const idx = items[0]?.dataIndex ?? 0;
            return dates[idx] ? formatShortDate(dates[idx]) : '';
          },
          label: (ctx) => {
            if (ctx.datasetIndex !== 0) return '';
            const val = ctx.parsed.y;
            if (val === null) return 'RSI (14): —';
            const zone = val >= 70 ? ` (${t.overbought})` : val <= 30 ? ` (${t.oversold})` : '';
            return `RSI (14): ${val.toFixed(2)}${zone}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: {
          color: tickColor,
          maxTicksLimit: 8,
          callback: (_v, idx) => (dates[idx] ? formatShortDate(dates[idx]).slice(0, 5) : ''),
        },
      },
      y: {
        min: 0,
        max: 100,
        grid: { color: gridColor },
        ticks: { color: tickColor, stepSize: 20 },
      },
    },
  };

  const macdData: ChartData<'bar' | 'line'> | null = macdCalc
    ? {
        labels: dates,
        datasets: [
          {
            type: 'bar' as const,
            label: 'Histogram',
            data: macdCalc.histogram,
            backgroundColor: macdCalc.histogram.map((v) =>
              v !== null && v >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)'
            ),
            borderRadius: 2,
            order: 3,
          },
          {
            type: 'line' as const,
            label: 'MACD (12, 26)',
            data: macdCalc.macd,
            borderColor: isLight ? '#0284c7' : '#38bdf8',
            borderWidth: 1.8,
            tension: 0.15,
            pointRadius: 0,
            order: 1,
          },
          {
            type: 'line' as const,
            label: 'Signal (9)',
            data: macdCalc.signal,
            borderColor: '#f59e0b',
            borderWidth: 1.5,
            tension: 0.15,
            pointRadius: 0,
            order: 2,
          },
        ],
      }
    : null;

  const macdOptions: ChartOptions<'bar' | 'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: tooltipBg,
        titleColor: tooltipTitle,
        bodyColor: tooltipBody,
        borderColor: tooltipBorder,
        borderWidth: 1,
        padding: 8,
        callbacks: {
          title: (items) => {
            const idx = items[0]?.dataIndex ?? 0;
            return dates[idx] ? formatShortDate(dates[idx]) : '';
          },
        },
      },
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: {
          color: tickColor,
          maxTicksLimit: 8,
          callback: (_v, idx) => (dates[idx] ? formatShortDate(dates[idx]).slice(0, 5) : ''),
        },
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: tickColor, maxTicksLimit: 5 },
      },
    },
  };

  return (
    <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-4">
      {showRSI && (
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-purple-300">
                {titlePrefix ? `${titlePrefix} • ` : ''}RSI (14)
              </span>
              <span className="text-[11px] text-slate-500">{t.overboughtOversold}</span>
            </div>
            {latestRsi !== null && (
              <span
                className={`font-mono font-semibold px-2 py-0.5 rounded ${
                  latestRsi >= 70
                    ? 'bg-rose-500/15 text-rose-300'
                    : latestRsi <= 30
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-purple-500/15 text-purple-200'
                }`}
              >
                {latestRsi.toFixed(1)}
              </span>
            )}
          </div>
          {values.length <= 14 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-500 bg-slate-950/50 rounded-xl border border-slate-800/70">
              {t.needMoreDaysRsi}
            </div>
          ) : (
            <div className="h-32 w-full">
              <Line data={rsiData} options={rsiOptions} />
            </div>
          )}
        </div>
      )}

      {showMACD && macdData && (
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-sky-300">
                {titlePrefix ? `${titlePrefix} • ` : ''}MACD (12, 26, 9)
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <span className="w-2.5 h-0.5 bg-sky-400" /> MACD
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <span className="w-2.5 h-0.5 bg-amber-400" /> Signal
              </span>
            </div>
          </div>
          {values.length < 27 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-500 bg-slate-950/50 rounded-xl border border-slate-800/70">
              {t.needMoreDaysMacd}
            </div>
          ) : (
            <div className="h-36 w-full">
              <Chart type="bar" data={macdData} options={macdOptions} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
