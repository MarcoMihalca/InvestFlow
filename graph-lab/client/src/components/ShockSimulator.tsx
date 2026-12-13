import { Flame, Play, Route } from 'lucide-react';
import type { GraphNode, ShockResult } from '../types';

interface ShockSimulatorProps {
  t: Record<string, string>;
  nodes: GraphNode[];
  triggerId: string;
  setTriggerId: (id: string) => void;
  shockPercent: number;
  setShockPercent: (v: number) => void;
  maxHops: number;
  setMaxHops: (h: number) => void;
  loading: boolean;
  result: ShockResult | null;
  onRun: () => void;
}

export function ShockSimulator({
  t,
  nodes,
  triggerId,
  setTriggerId,
  shockPercent,
  setShockPercent,
  maxHops,
  setMaxHops,
  loading,
  result,
  onRun,
}: ShockSimulatorProps) {
  const presets = [
    { id: 'EVT_TAIWAN_TARIFFS', label: 'Taiwan Chip Tariffs (-25%)', pct: -25 },
    { id: 'SUP_TSMC', label: 'TSMC Foundry Disruption (-30%)', pct: -30 },
    { id: 'EVT_AI_CAPEX_BOOM', label: 'AI CapEx Boom (+20%)', pct: 20 },
    { id: 'EVT_RO_ENERGY_TAX', label: 'BVB Energy Tax (-20%)', pct: -20 },
  ];

  return (
    <div className="w-[420px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-y-auto p-4 space-y-4 text-xs">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-rose-500" />
          {t.shockTitle}
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.shockSubtitle}</p>
      </div>

      {/* Quick Scenarios */}
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setTriggerId(p.id);
              setShockPercent(p.pct);
            }}
            className="px-2 py-1 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500/60 text-slate-700 dark:text-slate-300 transition cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="space-y-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
        <div className="space-y-1">
          <label className="font-semibold text-slate-700 dark:text-slate-200">{t.triggerNode}</label>
          <select
            value={triggerId}
            onChange={(e) => setTriggerId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                [{n.type}] {n.label} ({n.id})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              {t.shockMagnitude}
            </label>
            <span
              className={`font-mono font-bold ${
                shockPercent < 0 ? 'text-rose-500' : 'text-emerald-500'
              }`}
            >
              {shockPercent > 0 ? '+' : ''}
              {shockPercent}%
            </span>
          </div>
          <input
            type="range"
            min={-50}
            max={50}
            step={5}
            value={shockPercent}
            onChange={(e) => setShockPercent(Number(e.target.value))}
            className="w-full accent-rose-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between">
            <label className="font-semibold text-slate-700 dark:text-slate-200">{t.maxHops}</label>
            <span className="font-mono font-semibold text-cyan-500">{maxHops} hops</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((h) => (
              <button
                key={h}
                onClick={() => setMaxHops(h)}
                className={`py-1 rounded-md font-mono font-semibold border cursor-pointer ${
                  maxHops === h
                    ? 'border-rose-500 bg-rose-500/15 text-rose-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {h} {h === 1 ? 'Hop' : 'Hops'}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onRun}
          disabled={loading}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" />
          {loading ? 'Propagating...' : t.runSimulation}
        </button>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Affected Portfolios */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100">
                {t.affectedPortfolios}
              </h3>
              <span className="font-mono text-[10px] text-slate-400">{result.durationMs} ms</span>
            </div>
            <div className="space-y-2">
              {result.affectedPortfolios.map((pf) => {
                const neg = pf.totalImpactPct < 0;
                const barWidth = Math.min(100, Math.abs(pf.totalImpactPct) * 3.5);
                return (
                  <div
                    key={pf.portfolioId}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {pf.portfolioName}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          neg ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {pf.totalImpactPct > 0 ? '+' : ''}
                        {pf.totalImpactPct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${neg ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Exposed weight: <span className="font-mono">{pf.exposedWeightPct}%</span> (
                      {pf.affectedAssets.map((a) => `${a.assetId} ${a.assetImpactPct}%`).join(', ') ||
                        'Minimal'}
                      )
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hop-by-Hop Contagion */}
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5 text-amber-500" />
              {t.affectedNodes} ({result.affectedNodes.length})
            </h3>
            <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
              {result.affectedNodes.slice(0, 20).map((n) => (
                <div
                  key={n.nodeId}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">
                        H{n.hop}
                      </span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                        {n.nodeId}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        n.estimatedImpactPct < 0 ? 'text-rose-500' : 'text-emerald-500'
                      }`}
                    >
                      {n.estimatedImpactPct > 0 ? '+' : ''}
                      {n.estimatedImpactPct}%
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">
                    {n.path.join(' → ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
