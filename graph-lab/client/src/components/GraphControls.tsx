import { useState } from 'react';
import { Filter, Layers, Upload } from 'lucide-react';
import type { AlgorithmsPayload, ColorByMode, GraphNode, LayoutMode } from '../types';

interface GraphControlsProps {
  t: Record<string, string>;
  minCorr: number;
  setMinCorr: (v: number) => void;
  timeWindow: '3m' | '6m' | '1y';
  onChangeWindow: (w: '3m' | '6m' | '1y') => void;
  portfolioFilter: string;
  setPortfolioFilter: (id: string) => void;
  portfolios: GraphNode[];
  enabledEdgeTypes: Record<string, boolean>;
  toggleEdgeType: (type: string) => void;
  colorBy: ColorByMode;
  setColorBy: (m: ColorByMode) => void;
  layoutMode: LayoutMode;
  setLayoutMode: (l: LayoutMode) => void;
  algorithms: AlgorithmsPayload | null;
  onImportPortfolio: (jsonText: string) => Promise<void>;
}

const EDGE_TYPES = [
  { key: 'CORRELATED_WITH', label: 'CORRELATED_WITH (Pearson)', dot: 'bg-emerald-500' },
  { key: 'HOLDS', label: 'HOLDS (Portfolio)', dot: 'bg-indigo-500' },
  { key: 'DEPENDS_ON', label: 'DEPENDS_ON (Supply Chain)', dot: 'bg-amber-500' },
  { key: 'IN_SECTOR', label: 'IN_SECTOR', dot: 'bg-purple-500' },
  { key: 'LOCATED_IN', label: 'LOCATED_IN', dot: 'bg-teal-500' },
  { key: 'IMPACTS', label: 'IMPACTS (Macro Shock)', dot: 'bg-rose-500' },
];

export function GraphControls({
  t,
  minCorr,
  setMinCorr,
  timeWindow,
  onChangeWindow,
  portfolioFilter,
  setPortfolioFilter,
  portfolios,
  enabledEdgeTypes,
  toggleEdgeType,
  colorBy,
  setColorBy,
  layoutMode,
  setLayoutMode,
  algorithms,
  onImportPortfolio,
}: GraphControlsProps) {
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState(
    JSON.stringify(
      {
        name: 'Custom Tech Hedge',
        currency: 'USD',
        holdings: [
          { symbol: 'NVDA', amount: 400 },
          { symbol: 'AAPL', amount: 300 },
          { symbol: 'GLD', amount: 300 },
        ],
      },
      null,
      2
    )
  );
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    setImporting(true);
    try {
      await onImportPortfolio(importText);
      setShowImport(false);
    } finally {
      setImporting(false);
    }
  };

  return (
    <aside className="w-72 shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-slate-950 overflow-y-auto p-4 space-y-5 text-xs">
      {/* Correlation Threshold */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-cyan-500" />
            {t.corrThreshold}
          </label>
          <span className="font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
            |r| ≥ {minCorr.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={0.2}
          max={0.95}
          step={0.05}
          value={minCorr}
          onChange={(e) => setMinCorr(Number(e.target.value))}
          className="w-full accent-cyan-500 cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-400 font-mono">
          <span>0.20 (Dense)</span>
          <span>0.60</span>
          <span>0.95 (Strict)</span>
        </div>
      </div>

      {/* Time Window */}
      <div className="space-y-1.5">
        <div className="font-semibold text-slate-700 dark:text-slate-200">{t.timeWindow}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['3m', '6m', '1y'] as const).map((w) => (
            <button
              key={w}
              onClick={() => onChangeWindow(w)}
              className={`py-1.5 rounded-md font-mono font-semibold border transition cursor-pointer ${
                timeWindow === w
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              {w.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Portfolio Spotlight */}
      <div className="space-y-1.5">
        <div className="font-semibold text-slate-700 dark:text-slate-200">{t.portfolioSpotlight}</div>
        <select
          value={portfolioFilter}
          onChange={(e) => setPortfolioFilter(e.target.value)}
          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">{t.allPortfolios}</option>
          {portfolios.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} ({p.props?.currency || 'USD'})
            </option>
          ))}
        </select>
      </div>

      {/* Color-By Mode */}
      <div className="space-y-1.5">
        <div className="font-semibold text-slate-700 dark:text-slate-200">{t.colorBy}</div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['type', t.colorType],
              ['community', t.colorCommunity],
              ['risk', t.colorRisk],
              ['shock', t.colorShock],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => setColorBy(mode)}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                colorBy === mode
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Layout */}
      <div className="space-y-1.5">
        <div className="font-semibold text-slate-700 dark:text-slate-200">{t.layout}</div>
        <select
          value={layoutMode}
          onChange={(e) => setLayoutMode(e.target.value as LayoutMode)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs"
        >
          <option value="layered">Layered Lanes (Zero Overlap)</option>
          <option value="cose">Force-Directed (Spacious)</option>
          <option value="concentric">Concentric (Hubs)</option>
          <option value="circle">Circular Ring</option>
        </select>
      </div>

      {/* Edge Layers */}
      <div className="space-y-2">
        <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-cyan-500" />
          {t.edgeLayers}
        </div>
        <div className="space-y-1.5">
          {EDGE_TYPES.map((et) => (
            <label
              key={et.key}
              className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <input
                type="checkbox"
                checked={enabledEdgeTypes[et.key] !== false}
                onChange={() => toggleEdgeType(et.key)}
                className="accent-cyan-500 rounded"
              />
              <span className={`w-2 h-2 rounded-full ${et.dot}`} />
              <span className="truncate font-mono text-[11px]">{et.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Top Structural Jaccard Similarity */}
      {algorithms && algorithms.structuralSimilarity.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            Jaccard Structural Similarity
          </div>
          <div className="text-[10px] text-slate-400">{algorithms.engine}</div>
          <div className="space-y-1">
            {algorithms.structuralSimilarity.slice(0, 5).map((pair) => (
              <div
                key={`${pair.source}-${pair.target}`}
                className="flex items-center justify-between px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800/80 font-mono text-[11px]"
              >
                <span className="text-slate-700 dark:text-slate-200">
                  {pair.source} ↔ {pair.target}
                </span>
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  J={pair.jaccard.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Import Portfolio JSON */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setShowImport(!showImport)}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500 hover:text-cyan-500 transition cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          {t.importPortfolio}
        </button>

        {showImport && (
          <div className="mt-2 space-y-2">
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={7}
              className="w-full p-2 rounded-lg font-mono text-[10px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
            />
            <button
              onClick={handleImport}
              disabled={importing}
              className="w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition cursor-pointer disabled:opacity-50"
            >
              {importing ? 'Importing...' : 'Import Into Graph DB'}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
