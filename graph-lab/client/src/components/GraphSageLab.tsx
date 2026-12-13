import { useState } from 'react';
import { Brain, RefreshCw, Sparkles, Zap } from 'lucide-react';
import type { GraphSagePayload, InductiveInferResult } from '../types';

interface GraphSageLabProps {
  t: Record<string, string>;
  data: GraphSagePayload | null;
  loading: boolean;
  onRetrain: () => Promise<void>;
  onInferTicker: (symbol: string) => Promise<InductiveInferResult>;
}

export function GraphSageLab({
  t,
  data,
  loading,
  onRetrain,
  onInferTicker,
}: GraphSageLabProps) {
  const [ticker, setTicker] = useState('MSFT');
  const [inferring, setInferring] = useState(false);
  const [inferError, setInferError] = useState<string | null>(null);
  const [inferred, setInferred] = useState<InductiveInferResult | null>(null);

  const handleInfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker.trim()) return;
    setInferring(true);
    setInferError(null);
    try {
      const res = await onInferTicker(ticker.trim());
      setInferred(res);
    } catch (err: any) {
      setInferError(err.message);
    } finally {
      setInferring(false);
    }
  };

  // Compute SVG scatter bounds
  const allPts = [
    ...(data?.nodes || []).map((n) => ({ x: n.x, y: n.y })),
    ...(inferred ? [{ x: inferred.x, y: inferred.y }] : []),
  ];
  const minX = Math.min(-1, ...allPts.map((p) => p.x)) - 0.15;
  const maxX = Math.max(1, ...allPts.map((p) => p.x)) + 0.15;
  const minY = Math.min(-1, ...allPts.map((p) => p.y)) - 0.15;
  const maxY = Math.max(1, ...allPts.map((p) => p.y)) + 0.15;

  const mapX = (x: number) => 45 + ((x - minX) / Math.max(1e-6, maxX - minX)) * 510;
  const mapY = (y: number) => 315 - ((y - minY) / Math.max(1e-6, maxY - minY)) * 270;

  const riskColor = (score: number) => {
    if (score >= 70) return '#ef4444';
    if (score >= 50) return '#f59e0b';
    if (score >= 30) return '#06b6d4';
    return '#10b981';
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-[#070b14]">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-cyan-500" />
              {t.sageTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.sageSubtitle}</p>
          </div>
          <button
            onClick={onRetrain}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.retrainModel}
          </button>
        </div>

        {/* Architecture KPI strip */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Model</div>
              <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                PyTorch GraphSAGE
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Embedding Dim</div>
              <div className="font-mono font-bold text-cyan-500 mt-0.5">{data.embeddingDim}D → 2D PCA</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Training Epochs</div>
              <div className="font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {data.epochs} (loss: {data.finalLoss})
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Encoded Assets</div>
              <div className="font-mono font-bold text-emerald-500 mt-0.5">
                {data.nodes.length} nodes
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 2D PCA Embedding Scatter Plot */}
          <div className="lg:col-span-2 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                2D Embedding Space (PCA Projection) — Distance = Structural & Return Dissimilarity
              </h3>
              <div className="flex items-center gap-3 text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Low Risk
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Med
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> High Risk
                </span>
              </div>
            </div>

            <svg viewBox="0 0 600 350" className="w-full h-80 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200/70 dark:border-slate-800">
              {/* Grid lines */}
              <line x1="45" y1="180" x2="555" y2="180" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />
              <line x1="300" y1="35" x2="300" y2="315" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />

              {data?.nodes.map((n) => {
                const cx = mapX(n.x);
                const cy = mapY(n.y);
                return (
                  <g key={n.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={7}
                      fill={riskColor(n.riskScore)}
                      fillOpacity={0.85}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <text
                      x={cx + 9}
                      y={cy + 3}
                      fontSize={10}
                      fontFamily="JetBrains Mono, monospace"
                      className="fill-slate-700 dark:fill-slate-200 font-semibold"
                    >
                      {n.id}
                    </text>
                  </g>
                );
              })}

              {/* Inductively Inferred Unseen Node */}
              {inferred && (
                <g>
                  <circle
                    cx={mapX(inferred.x)}
                    cy={mapY(inferred.y)}
                    r={11}
                    fill="#ec4899"
                    fillOpacity={0.25}
                  />
                  <circle
                    cx={mapX(inferred.x)}
                    cy={mapY(inferred.y)}
                    r={7}
                    fill="#ec4899"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <text
                    x={mapX(inferred.x) + 10}
                    y={mapY(inferred.y) + 3}
                    fontSize={11}
                    fontFamily="JetBrains Mono, monospace"
                    fill="#ec4899"
                    fontWeight="bold"
                  >
                    ★ {inferred.id} (NEW)
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Live Inductive Inference Card */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <div className="flex items-center gap-1.5 text-pink-500 font-bold text-sm">
              <Zap className="w-4 h-4" />
              {t.inductiveTitle}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.inductiveDesc}
            </p>

            <form onSubmit={handleInfer} className="flex gap-2">
              <input
                type="text"
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="MSFT, ASML, JPM..."
                className="flex-1 px-3 py-2 rounded-lg font-mono text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={inferring}
                className="px-3 py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {inferring ? '...' : t.inferBtn}
              </button>
            </form>

            {inferError && (
              <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500 text-[11px]">{inferError}</div>
            )}

            {inferred && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-sm text-pink-500">{inferred.id}</div>
                    <div className="text-[10px] text-slate-400">
                      retrained=false • {inferred.dataSource}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Predicted Risk</div>
                    <div className="font-mono font-bold text-base text-amber-500">
                      {inferred.riskScore}/100
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] uppercase text-slate-400 mb-1">
                    Closest Peers (Embedding Space)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {inferred.mostSimilarPeers.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]"
                      >
                        {p.id} ({p.embeddingSimilarity.toFixed(2)})
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] uppercase text-emerald-500 mb-1">
                    Best Diversification Hedges
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {inferred.bestDiversificationHedges.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px]"
                      >
                        {p.id} ({p.embeddingSimilarity.toFixed(2)})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Tables: Risk Leaderboard & Anti-Correlated Pairs */}
        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                Predicted Systemic Contagion Risk Leaderboard
              </h3>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.nodes.map((n) => (
                  <div key={n.id} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-900 dark:text-white mr-2">
                        {n.id}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{n.sector}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-slate-400">β={n.beta}</span>
                      <span
                        className="px-2 py-0.5 rounded font-bold text-white text-[11px]"
                        style={{ backgroundColor: riskColor(n.riskScore) }}
                      >
                        {n.riskScore}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-500" />
                Most Uncorrelated Pairs (Embedding Cosine Similarity)
              </h3>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.diversificationPairs.map((pair) => (
                  <div
                    key={`${pair.source}-${pair.target}`}
                    className="py-2 flex items-center justify-between font-mono"
                  >
                    <span className="text-slate-800 dark:text-slate-100 font-semibold">
                      {pair.source} ↔ {pair.target}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      cos = {pair.embeddingSimilarity.toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
