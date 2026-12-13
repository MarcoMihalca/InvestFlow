import { useEffect, useState } from 'react';
import { Flame, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../api';
import type {
  DiversificationCandidate,
  GraphEdge,
  GraphNode,
  NodeAlgoMetric,
} from '../types';

interface NodeInspectorProps {
  t: Record<string, string>;
  node: GraphNode | null;
  edges: GraphEdge[];
  nodesById: Map<string, GraphNode>;
  metric?: NodeAlgoMetric;
  onSelectNode: (id: string) => void;
  onTriggerShock: (nodeId: string) => void;
}

export function NodeInspector({
  t,
  node,
  edges,
  nodesById,
  metric,
  onSelectNode,
  onTriggerShock,
}: NodeInspectorProps) {
  const [divRecs, setDivRecs] = useState<DiversificationCandidate[]>([]);

  useEffect(() => {
    if (node?.type === 'Portfolio') {
      api
        .getDiversification(node.id)
        .then((res) => setDivRecs(res.recommendations))
        .catch(() => setDivRecs([]));
    } else {
      setDivRecs([]);
    }
  }, [node]);

  if (!node) {
    return (
      <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-800/90 bg-white dark:bg-slate-950 p-5 flex flex-col justify-center items-center text-center">
        <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-400 mb-3">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
          {t.nodeInspector}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {t.selectNodeHint}
        </p>
      </aside>
    );
  }

  const incident = edges.filter((e) => e.source === node.id || e.target === node.id);
  const correlations = incident
    .filter((e) => e.type === 'CORRELATED_WITH')
    .map((e) => ({
      peerId: e.source === node.id ? e.target : e.source,
      pearson: Number(e.props?.pearson ?? 0),
    }))
    .sort((a, b) => Math.abs(b.pearson) - Math.abs(a.pearson));

  const structural = incident.filter((e) => e.type !== 'CORRELATED_WITH');

  return (
    <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-800/90 bg-white dark:bg-slate-950 overflow-y-auto p-4 space-y-4 text-xs">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
            {node.type}
          </span>
          <span className="font-mono text-[11px] text-slate-400">{node.id}</span>
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
          {node.label}
        </h3>
      </div>

      {/* Centrality & Risk Metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="text-[10px] text-slate-400 uppercase">PageRank</div>
          <div className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">
            {metric?.pagerank !== undefined ? metric.pagerank.toFixed(4) : '—'}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="text-[10px] text-slate-400 uppercase">Louvain Cluster</div>
          <div className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">
            {metric?.community !== undefined ? `#${metric.community}` : '—'}
          </div>
        </div>
        {node.type === 'Asset' && (
          <>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">Beta / Vol</div>
              <div className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">
                {Number(node.props?.beta ?? 1).toFixed(2)} /{' '}
                {Math.round(Number(node.props?.volatility ?? 0.25) * 100)}%
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase">GNN Risk</div>
              <div className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400">
                {node.props?.gnnRiskScore !== undefined ? `${node.props.gnnRiskScore}/100` : '—'}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Trigger Shock CTA */}
      <button
        onClick={() => onTriggerShock(node.id)}
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium transition cursor-pointer shadow-xs"
      >
        <Flame className="w-3.5 h-3.5" />
        {t.triggerShockHere}
      </button>

      {/* Statistical Correlations */}
      {correlations.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {t.strongestCorrs} ({correlations.length})
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {correlations.map((c) => {
              const peer = nodesById.get(c.peerId);
              const positive = c.pearson >= 0;
              return (
                <button
                  key={c.peerId}
                  onClick={() => onSelectNode(c.peerId)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 transition cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    {positive ? (
                      <TrendingUp className="w-3 h-3 text-emerald-500 shrink-0" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-rose-500 shrink-0" />
                    )}
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {c.peerId}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate">
                      {peer?.label}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-semibold ${
                      positive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {positive ? '+' : ''}
                    {c.pearson.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Structural & Causal Links */}
      {structural.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {t.structuralLinks} ({structural.length})
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {structural.map((e, i) => {
              const outgoing = e.source === node.id;
              const otherId = outgoing ? e.target : e.source;
              const other = nodesById.get(otherId);
              return (
                <button
                  key={`${otherId}-${e.type}-${i}`}
                  onClick={() => onSelectNode(otherId)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 transition text-left cursor-pointer"
                >
                  <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
                    {outgoing ? `-[${e.type}]->` : `<-[${e.type}]-`}
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate ml-2">
                    {other?.label || otherId}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Diversification Picks for Portfolio */}
      {divRecs.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="font-semibold text-emerald-600 dark:text-emerald-400">
            {t.diversificationRecs}
          </div>
          <div className="space-y-1">
            {divRecs.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelectNode(d.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-emerald-500/5 border border-emerald-500/20 hover:bg-emerald-500/10 transition cursor-pointer"
              >
                <div className="text-left truncate">
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {d.id}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{d.sector || d.name}</div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  avg r={d.avgCorrelation.toFixed(2)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
