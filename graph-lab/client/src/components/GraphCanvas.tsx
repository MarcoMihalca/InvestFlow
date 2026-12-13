import { useEffect, useRef } from 'react';
import cytoscape, { type Core } from 'cytoscape';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  ColorByMode,
  GraphEdge,
  GraphNode,
  LayoutMode,
  NodeAlgoMetric,
  ShockResult,
  Theme,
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

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  enabledEdgeTypes: Record<string, boolean>;
  colorBy: ColorByMode;
  layoutMode: LayoutMode;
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

    const highlightSet = new Set(highlightedNodeIds);
    const hasHighlight = highlightSet.size > 0;

    const filteredEdges = edges.filter((e) => enabledEdgeTypes[e.type] !== false);
    const nodeIdSet = new Set(nodes.map((n) => n.id));
    const validEdges = filteredEdges.filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target));

    const maxPr = Math.max(
      0.01,
      ...Object.values(nodeMetrics).map((m) => m.pagerank || 0.01)
    );

    const elements = [
      ...nodes.map((n) => {
        const m = nodeMetrics[n.id] || {};
        const prNorm = (m.pagerank || 0.02) / maxPr;
        const baseSize = n.type === 'Portfolio' ? 42 : n.type === 'Supplier' ? 38 : 30;
        const size = Math.round(baseSize + prNorm * 18);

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
        const displayLabel =
          colorBy === 'shock' && impact !== undefined
            ? `${n.type === 'Asset' ? n.id : n.label}\n(${impact > 0 ? '+' : ''}${impact}%)`
            : n.type === 'Asset'
            ? n.id
            : n.label;

        return {
          data: {
            id: n.id,
            label: displayLabel,
            nodeType: n.type,
            bg,
            size,
            shape: shapeMap[n.type] || 'ellipse',
            dimmed: hasHighlight && !highlightSet.has(n.id),
            selectedRing: n.id === selectedNodeId,
          },
        };
      }),
      ...validEdges.map((e, idx) => {
        const isCorr = e.type === 'CORRELATED_WITH';
        const pearson = Number(e.props?.pearson ?? 0);
        let lineColor = theme === 'dark' ? '#475569' : '#94a3b8';
        let width = 1.6;
        let lineStyle: 'solid' | 'dashed' | 'dotted' = 'solid';
        let edgeLabel = '';

        if (isCorr) {
          lineColor = pearson >= 0 ? '#10b981' : '#f43f5e';
          width = Math.max(1.2, Math.abs(pearson) * 4.5);
          edgeLabel = `${pearson >= 0 ? '+' : ''}${pearson.toFixed(2)}`;
        } else if (e.type === 'DEPENDS_ON') {
          lineColor = '#f59e0b';
          width = 2.2;
          lineStyle = 'dashed';
          edgeLabel = 'DEPENDS_ON';
        } else if (e.type === 'IMPACTS') {
          lineColor = '#f43f5e';
          width = 2.4;
          lineStyle = 'dashed';
          edgeLabel = 'IMPACTS';
        } else if (e.type === 'HOLDS') {
          lineColor = '#6366f1';
          width = 2;
        } else if (e.type === 'IN_SECTOR') {
          lineColor = '#a855f7';
          width = 1.2;
          lineStyle = 'dotted';
        }

        const dimmed =
          hasHighlight && (!highlightSet.has(e.source) || !highlightSet.has(e.target));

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

    const labelColor = theme === 'dark' ? '#e2e8f0' : '#0f172a';
    const textOutline = theme === 'dark' ? '#020617' : '#ffffff';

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
            'font-size': 10,
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-wrap': 'wrap',
            'text-max-width': '90px',
            'text-outline-width': 2,
            'text-outline-color': textOutline,
            'border-width': 2,
            'border-color': theme === 'dark' ? '#0f172a' : '#ffffff',
            'transition-property': 'opacity, border-width, border-color',
            'transition-duration': 150,
          },
        },
        {
          selector: 'node[?dimmed]',
          style: {
            opacity: 0.2,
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
            opacity: 0.72,
          },
        },
        {
          selector: 'edge[edgeType = "CORRELATED_WITH"]',
          style: {
            'target-arrow-shape': 'none',
            label: 'data(edgeLabel)',
            'font-size': 8.5,
            color: theme === 'dark' ? '#cbd5e1' : '#334155',
            'text-background-color': theme === 'dark' ? '#0f172a' : '#f8fafc',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
          },
        },
        {
          selector: 'edge[?dimmed]',
          style: {
            opacity: 0.08,
            label: '',
          },
        },
      ],
      layout:
        layoutMode === 'cose'
          ? {
              name: 'cose',
              animate: false,
              nodeRepulsion: () => 9500,
              idealEdgeLength: () => 115,
              padding: 36,
            }
          : {
              name: layoutMode,
              animate: false,
              padding: 36,
            },
      minZoom: 0.3,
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
    cyRef.current?.fit(undefined, 36);
  };

  return (
    <div className="relative w-full h-full bg-slate-50 dark:bg-[#070b14] overflow-hidden">
      {/* Subtle radial dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-25"
        style={{
          backgroundImage:
            theme === 'dark'
              ? 'radial-gradient(#334155 1px, transparent 1px)'
              : 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />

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

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 shadow-sm max-w-xl">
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
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> MacroEvent
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-emerald-500" /> +r Corr
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-rose-500" /> -r Hedge
        </span>
      </div>
    </div>
  );
}
