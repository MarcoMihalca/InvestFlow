import { useState } from 'react';
import { Play, Terminal, X } from 'lucide-react';
import { api } from '../api';
import type { CypherTrace } from '../types';

interface CypherConsoleProps {
  traces: CypherTrace[];
  provider: string;
  onClose: () => void;
  onQueryExecuted: () => void;
}

const PRESET_QUERIES = [
  {
    label: '1000$ Domino Exposure (Taiwan/TSMC)',
    cypher: `MATCH (p:Portfolio {id: 'PF_1000'})-[h:HOLDS]->(a:Asset)-[:DEPENDS_ON*1..2]->(sup:Supplier)-[:LOCATED_IN]->(c:Country)
RETURN p.name AS portfolio, a.id AS asset, round(h.weight * 100) AS weightPct, sup.name AS supplier, c.name AS country
ORDER BY weightPct DESC`,
  },
  {
    label: 'Top Pearson Correlations (|r| >= 0.6)',
    cypher: `MATCH (a:Asset)-[r:CORRELATED_WITH]-(b:Asset)
WHERE a.id < b.id AND abs(r.pearson) >= 0.6
RETURN a.id AS assetA, b.id AS assetB, r.pearson AS pearson, r.polarity AS polarity
ORDER BY abs(r.pearson) DESC
LIMIT 15`,
  },
  {
    label: 'Best Anti-Correlated Hedges (r < 0)',
    cypher: `MATCH (a:Asset)-[r:CORRELATED_WITH]-(b:Asset)
WHERE a.id < b.id AND r.pearson < 0
RETURN a.id AS assetA, b.id AS assetB, r.pearson AS pearson
ORDER BY r.pearson ASC
LIMIT 12`,
  },
  {
    label: 'Macro Shock -> Portfolio Paths',
    cypher: `MATCH (e:MacroEvent)-[:IMPACTS]->(t)<-[:IN_SECTOR|DEPENDS_ON|LOCATED_IN*1..2]-(a:Asset)<-[:HOLDS]-(p:Portfolio)
RETURN DISTINCT e.title AS event, t.name AS bottleneck, a.id AS asset, p.name AS portfolio
LIMIT 20`,
  },
];

export function CypherConsole({
  traces,
  provider,
  onClose,
  onQueryExecuted,
}: CypherConsoleProps) {
  const [tab, setTab] = useState<'traces' | 'runner'>('traces');
  const [cypher, setCypher] = useState(PRESET_QUERIES[0].cypher);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ durationMs: number; rowCount: number; rows: any[] } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const runQuery = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.executeCypher(cypher);
      setResult(res);
      onQueryExecuted();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-72 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 flex flex-col text-xs z-30">
      {/* Header */}
      <div className="h-9 px-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono font-semibold text-cyan-400">
            <Terminal className="w-3.5 h-3.5" />
            <span>CYPHER ENGINE ({provider.toUpperCase()})</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTab('traces')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                tab === 'traces' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Live Query Trace ({traces.length})
            </button>
            <button
              onClick={() => setTab('runner')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                tab === 'runner' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Interactive Runner
            </button>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      {tab === 'traces' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2 font-mono">
          {traces.map((tr) => (
            <div
              key={tr.id}
              className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1"
            >
              <div className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 uppercase">
                    {tr.provider}
                  </span>
                  <span className="font-semibold text-slate-200">{tr.label}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-400">
                  <span>{tr.rowCount} rows</span>
                  <span className="text-emerald-400">{tr.durationMs} ms</span>
                </div>
              </div>
              <pre className="text-[11px] text-slate-300 whitespace-pre-wrap break-all">
                {tr.cypher}
              </pre>
              {tr.error && <div className="text-rose-400 text-[10px]">Error: {tr.error}</div>}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800 overflow-hidden">
          <div className="p-3 flex flex-col gap-2 overflow-hidden">
            <div className="flex flex-wrap gap-1">
              {PRESET_QUERIES.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setCypher(p.cypher)}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 hover:border-cyan-500 text-[10px] text-slate-300 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <textarea
              value={cypher}
              onChange={(e) => setCypher(e.target.value)}
              className="flex-1 p-2 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-500 resize-none"
            />
            <div className="flex justify-end">
              <button
                onClick={runQuery}
                disabled={running}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3 h-3" />
                {running ? 'Running...' : 'Execute Cypher'}
              </button>
            </div>
          </div>

          <div className="p-3 overflow-auto font-mono text-[11px]">
            {error && <div className="text-rose-400 mb-2">Error: {error}</div>}
            {result ? (
              <div className="space-y-2">
                <div className="text-[10px] text-emerald-400">
                  Returned {result.rowCount} rows in {result.durationMs} ms
                </div>
                <pre className="text-slate-300 whitespace-pre-wrap">
                  {JSON.stringify(result.rows, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="text-slate-500">Run a Cypher query to inspect raw graph records.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
