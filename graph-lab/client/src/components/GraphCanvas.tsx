import { useEffect, useRef } from 'react';
import cytoscape, { type Core } from 'cytoscape';
import { Flame, GitBranch, Maximize2, Network, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  ColorByMode,
  GraphEdge,
  GraphNode,
  LayoutMode,
  NodeAlgoMetric,
  ShockResult,
  Theme,
  ViewLens,
} from '../types';

const TYPE_COLORS: Record<string, string> = {
  Asset: '#06b6d4',
  Portfolio: '#6366f1',
  Sector: '#a855f7',
  Supplier: '#f59e0b',
  Country: '#14b8a6',
  MacroEvent: '#f43f5e',
};

const COMMUNITY_PALETTE = [
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#3b82f6',
  '#ef4444',
  '#84cc16',
];

const SHORT_LABELS: Record<string, string> = {
  EVT_TAIWAN_TARIFFS: 'Taiwan Chip Tariffs',
  EVT_AI_CAPEX_BOOM: 'AI CapEx Boom',
  EVT_FED_RATE_HIKE: 'Fed Rate Hike',
  EVT_RO_ENERGY_TAX: 'RO Energy Tax',
  SUP_AWS_CLOUD: 'AI Data Centers',
  SUP_BNR: 'BNR Policy',
  SUP_TSMC: 'TSMC',
  SUP_ASML: 'ASML',
  CTRY_USA: 'USA',
  CTRY_GLOBAL: 'Global',
  SEC_RO_ENERGY: 'RO Energy',
  SEC_RO_BANKS: 'RO Banks (BVB)',
  SEC_CRYPTO: 'Crypto',
  SEC_BIG_TECH: 'Big Tech',
  SEC_EV_AUTO: 'EV & Auto',
  SEC_METALS: 'Gold / Metals',
  SEC_INDEX_ETF: 'Index ETF',
};

function shortenLabel(n: GraphNode): string {
  if (n.type === 'Asset') return n.id;
  if (SHORT_LABELS[n.id]) return SHORT_LABELS[n.id];
  return n.label.length > 20 ? `${n.label.slice(0, 18)}…` : n.label;
}

function riskToColor(score?: number): string {
  if (score === undefined || score === null) return '#64748b';
  if (score >= 70) return '#ef4444';
  if (score >= 50) return '#f59e0b';
  if (score >= 30) return '#06b6d4';
  return '#10b981';
}

function shockToColor(impactPct?: number): string {
  if (impactPct === undefined) return '#475569';
  if (impactPct <= -12) return '#dc2626';
  if (impactPct <= -4) return '#f97316';
  if (impactPct < 0) return '#facc15';
  if (impactPct >= 4) return '#10b981';
  return '#34d399';
}

// Deterministic zero-overlap architectural lane positions
function computeLayeredPositions(nodes: GraphNode[]): Record<string, { x: number; y: number }> {
  const columns: Record<string, GraphNode[]> = {
    Portfolio: [],
    AssetUS: [],
    AssetOther: [],
    SectorSupplier: [],
    CountryMacro: [],
  };

  for (const n of nodes) {
    if (n.type === 'Portfolio') {
      columns.Portfolio.push(n);
    } else if (n.type === 'Asset') {
      const isRoOrAlt = n.id.endsWith('.RO') || n.id.includes('-USD') || n.id === 'GLD' || n.id === 'SPY';
      if (isRoOrAlt) columns.AssetOther.push(n);
      else columns.AssetUS.push(n);
    } else if (n.type === 'Sector' || n.type === 'Supplier') {
      columns.SectorSupplier.push(n);
    } else {
      columns.CountryMacro.push(n);
    }
  }

  // Sort within each column for visual coherence
  columns.SectorSupplier.sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
  columns.CountryMacro.sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));

  const xCoords: Record<string, number> = {
    Portfolio: 0,
    AssetUS: 310,
    AssetOther: 560,
    SectorSupplier: 860,
    CountryMacro: 1160,
  };

  const positions: Record<string, { x: number; y: number }> = {};
  for (const [colKey, list] of Object.entries(columns)) {
    const spacingY = colKey === 'Portfolio' ? 145 : colKey.startsWith('Asset') ? 92 : 108;
    const totalH = (list.length - 1) * spacingY;
    list.forEach((n, idx) => {
      // Slight horizontal stagger for long asset columns so correlation labels don't collide
      const staggerX = colKey.startsWith('Asset') ? (idx % 2 === 0 ? -24 : 24) : 0;
      positions[n.id] = {
        x: xCoords[colKey] + staggerX,
        y: idx * spacingY - totalH / 2,
      };
    });
  }
  return positions;
}

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  enabledEdgeTypes: Record<string, boolean>;
  colorBy: ColorByMode;
  layoutMode: LayoutMode;
  viewLens?: ViewLens;
  onSelectLens?: (lens: ViewLens) => void;
  theme: Theme;
  selectedNodeId: string | null;
  highlightedNodeIds: string[];
  nodeMetrics: Record<string, NodeAlgoMetric>;
  shockResult: ShockResult | null;
  onSelectNode: (id: string | null) => void;
}

export function GraphCanvas({
  nodes,
  edges,
  enabledEdgeTypes,
  colorBy,
  layoutMode,
  viewLens,
  onSelectLens,
  theme,
  selectedNodeId,
  highlightedNodeIds,
  nodeMetrics,
  shockResult,
  onSelectNode,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const shockMap = new Map<string, number>();
    if (shockResult) {
      for (const n of shockResult.affectedNodes) {
        shockMap.set(n.nodeId, n.estimatedImpactPct);
      }
    }

    const filteredEdges = edges.filter((e) => enabledEdgeTypes[e.type] !== false);
    const nodeIdSet = new Set(nodes.map((n) => n.id));
    const validEdges = filteredEdges.filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target));

    // Build interactive spotlight set: explicit highlights OR selected node + its direct neighbors
    const focusSet = new Set<string>(highlightedNodeIds);
    if (focusSet.size === 0 && selectedNodeId) {
      focusSet.add(selectedNodeId);
      for (const e of validEdges) {
        if (e.source === selectedNodeId) focusSet.add(e.target);
        if (e.target === selectedNodeId) focusSet.add(e.source);
      }
    }
    const hasFocus = focusSet.size > 0;

    const maxPr = Math.max(0.01, ...Object.values(nodeMetrics).map((m) => m.pagerank || 0.01));
    const layeredPos = layoutMode === 'layered' ? computeLayeredPositions(nodes) : null;

    const elements = [
      ...nodes.map((n) => {
        const m = nodeMetrics[n.id] || {};
        const prNorm = (m.pagerank || 0.02) / maxPr;
        const baseSize = n.type === 'Portfolio' ? 38 : n.type === 'Supplier' ? 34 : 28;
        const size = Math.round(baseSize + prNorm * 12);

        let bg = TYPE_COLORS[n.type] || '#64748b';
        if (colorBy === 'community') {
          bg = COMMUNITY_PALETTE[(m.community ?? 0) % COMMUNITY_PALETTE.length];
        } else if (colorBy === 'risk') {
          bg = riskToColor(n.props?.gnnRiskScore);
        } else if (colorBy === 'shock' && shockResult) {
          bg = shockToColor(shockMap.get(n.id));
        }

        const shapeMap: Record<string, string> = {
          Portfolio: 'diamond',
          Asset: 'ellipse',
          Sector: 'round-rectangle',
          Supplier: 'hexagon',
          Country: 'tag',
          MacroEvent: 'triangle',
        };

        const impact = shockMap.get(n.id);
        const baseLabel = shortenLabel(n);
        const displayLabel =
          colorBy === 'shock' && impact !== undefined
            ? `${baseLabel}\n(${impact > 0 ? '+' : ''}${impact}%)`
            : baseLabel;

        return {
          data: {
            id: n.id,
            label: displayLabel,
            nodeType: n.type,
            bg,
            size,
            shape: shapeMap[n.type] || 'ellipse',
            dimmed: hasFocus && !focusSet.has(n.id),
            selectedRing: n.id === selectedNodeId,
          },
          ...(layeredPos && layeredPos[n.id] ? { position: layeredPos[n.id] } : {}),
        };
      }),
      ...validEdges.map((e, idx) => {
        const isCorr = e.type === 'CORRELATED_WITH';
        const pearson = Number(e.props?.pearson ?? 0);
        let lineColor = theme === 'dark' ? '#475569' : '#94a3b8';
        let width = 1.4;
        let lineStyle: 'solid' | 'dashed' | 'dotted' = 'solid';
        let edgeLabel = '';

        const edgeFocused =
          hasFocus &&
          focusSet.has(e.source) &&
          focusSet.has(e.target) &&
          (!selectedNodeId || e.source === selectedNodeId || e.target === selectedNodeId);

        if (isCorr) {
          lineColor = pearson >= 0 ? '#10b981' : '#f43f5e';
          width = Math.max(1.2, Math.abs(pearson) * 3.8);
          // Show Pearson numeric label when focused OR in pure correlation view to avoid clutter
          if (edgeFocused || viewLens === 'correlations') {
            edgeLabel = `${pearson >= 0 ? '+' : ''}${pearson.toFixed(2)}`;
          }
        } else if (e.type === 'DEPENDS_ON') {
          lineColor = '#f59e0b';
          width = 2.0;
          lineStyle = 'dashed';
          if (edgeFocused) edgeLabel = 'DEPENDS_ON';
        } else if (e.type === 'IMPACTS') {
          lineColor = '#f43f5e';
          width = 2.2;
          lineStyle = 'dashed';
          if (edgeFocused) edgeLabel = 'IMPACTS';
        } else if (e.type === 'HOLDS') {
          lineColor = '#6366f1';
          width = 1.8;
        } else if (e.type === 'IN_SECTOR') {
          lineColor = '#a855f7';
          width = 1.1;
          lineStyle = 'dotted';
        }

        const dimmed = hasFocus && !edgeFocused;

        return {
          data: {
            id: `e_${idx}_${e.source}_${e.target}_${e.type}`,
            source: e.source,
            target: e.target,
            edgeType: e.type,
            lineColor,
            width,
            lineStyle,
            edgeLabel,
            dimmed,
          },
        };
      }),
    ];

    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const labelColor = theme === 'dark' ? '#f1f5f9' : '#0f172a';
    const pillBg = theme === 'dark' ? '#0b1222' : '#ffffff';

    const layoutConfig: any =
      layoutMode === 'layered'
        ? { name: 'preset', fit: true, padding: 55 }
        : layoutMode === 'cose'
        ? {
            name: 'cose',
            animate: false,
            nodeRepulsion: () => 65000,
            idealEdgeLength: () => 190,
            nodeOverlap: 36,
            componentSpacing: 140,
            gravity: 0.15,
            numIter: 800,
            padding: 55,
          }
        : {
            name: layoutMode,
            animate: false,
            padding: 55,
            spacingFactor: 1.45,
          };

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(bg)',
            label: 'data(label)',
            shape: 'data(shape)' as any,
            width: 'data(size)',
            height: 'data(size)',
            color: labelColor,
            'font-size': 10.5,
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'text-wrap': 'wrap',
            'text-max-width': '110px',
            'text-background-color': pillBg,
            'text-background-opacity': 0.82,
            'text-background-padding': '3px',
            'text-background-shape': 'roundrectangle',
            'border-width': 2,
            'border-color': theme === 'dark' ? '#0f172a' : '#ffffff',
          },
        },
        {
          selector: 'node[?dimmed]',
          style: {
            opacity: 0.14,
          },
        },
        {
          selector: 'node[?selectedRing]',
          style: {
            'border-width': 4,
            'border-color': '#22d3ee',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 'data(width)',
            'line-color': 'data(lineColor)',
            'target-arrow-color': 'data(lineColor)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.75,
            'curve-style': 'bezier',
            'line-style': 'data(lineStyle)' as any,
            opacity: 0.65,
            label: 'data(edgeLabel)',
            'font-size': 9,
            'font-weight': 600,
            color: theme === 'dark' ? '#e2e8f0' : '#1e293b',
            'text-background-color': pillBg,
            'text-background-opacity': 0.9,
            'text-background-padding': '2px',
          },
        },
        {
          selector: 'edge[edgeType = "CORRELATED_WITH"]',
          style: {
            'target-arrow-shape': 'none',
          },
        },
        {
          selector: 'edge[?dimmed]',
          style: {
            opacity: 0.06,
            label: '',
          },
        },
      ],
      layout: layoutConfig,
      minZoom: 0.25,
      maxZoom: 3,
    });

    cy.on('tap', 'node', (evt) => {
      onSelectNode(evt.target.id());
    });
    cy.on('tap', (evt) => {
      if (evt.target === cy) onSelectNode(null);
    });

    cyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [
    nodes,
    edges,
    enabledEdgeTypes,
    colorBy,
    layoutMode,
    viewLens,
    theme,
    selectedNodeId,
    highlightedNodeIds,
    nodeMetrics,
    shockResult,
    onSelectNode,
  ]);

  const zoomBy = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  };

  const fitGraph = () => {
    cyRef.current?.fit(undefined, 50);
  };

  return (
    <div className="relative w-full h-full bg-slate-50 dark:bg-[#070b14] overflow-hidden">
      {/* Subtle radial dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-20"
        style={{
          backgroundImage:
            theme === 'dark'
              ? 'radial-gradient(#334155 1px, transparent 1px)'
              : 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Quick Visual Lens Bar */}
      {onSelectLens && (
        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm text-[11px]">
          <button
            onClick={() => onSelectLens('correlations')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              viewLens === 'correlations'
                ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/40'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            1. Hartă Corelații (Clean)
          </button>
          <button
            onClick={() => onSelectLens('layered')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              viewLens === 'layered'
                ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/40'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            2. Flux Pe Coloane (Fără Suprapuneri)
          </button>
          <button
            onClick={() => onSelectLens('domino')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              viewLens === 'domino'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/40'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            3. Efect Domino (1000$ → TSMC)
          </button>
        </div>
      )}

      <div ref={containerRef} className="w-full h-full relative z-10" />

      {/* Zoom Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-800 rounded-lg p-1 shadow-sm">
        <button
          onClick={() => zoomBy(1.25)}
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => zoomBy(0.8)}
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={fitGraph}
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
          title="Fit View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Legend + Click hint */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 shadow-sm max-w-2xl">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> Asset
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rotate-45 bg-indigo-500" /> Portfolio
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Supplier
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-xs bg-purple-500" /> Sector
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" /> Country
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Macro
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-emerald-500" /> +r Corr
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-rose-500" /> -r Hedge
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <span className="text-[10px] text-cyan-600 dark:text-cyan-400">
          Click any node to isolate its links
        </span>
      </div>
    </div>
  );
}
