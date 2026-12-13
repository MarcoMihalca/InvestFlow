export type Lang = 'en' | 'ro';
export type Theme = 'dark' | 'light';
export type ActiveTab = 'explorer' | 'shock' | 'graphsage' | 'graphrag';
export type ColorByMode = 'type' | 'community' | 'risk' | 'shock';
export type LayoutMode = 'layered' | 'cose' | 'concentric' | 'circle';
export type ViewLens = 'layered' | 'correlations' | 'domino';

export interface GraphNode {
  id: string;
  type: 'Asset' | 'Portfolio' | 'Sector' | 'Country' | 'Supplier' | 'MacroEvent' | string;
  label: string;
  props: Record<string, any>;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: 'CORRELATED_WITH' | 'HOLDS' | 'IN_SECTOR' | 'DEPENDS_ON' | 'LOCATED_IN' | 'IMPACTS' | string;
  props: Record<string, any>;
}

export interface GraphPayload {
  provider: string;
  correlationsMeta: {
    window: string;
    computedAt: string | null;
    liveCount: number;
    fallbackCount: number;
    edgesWritten: number;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface NodeAlgoMetric {
  pagerank?: number;
  community?: number;
  betweenness?: number;
}

export interface AlgorithmsPayload {
  engine: string;
  provider: string;
  nodeMetrics: Record<string, NodeAlgoMetric>;
  structuralSimilarity: Array<{
    source: string;
    target: string;
    jaccard: number;
    sharedNodes: number;
  }>;
}

export interface DiversificationCandidate {
  id: string;
  name: string;
  sector: string | null;
  avgCorrelation: number;
  minCorrelation: number;
  volatility: number | null;
  beta: number | null;
}

export interface ShockResult {
  triggerId: string;
  shockPercent: number;
  maxHops: number;
  affectedNodes: Array<{
    nodeId: string;
    name?: string;
    type?: string;
    hop: number;
    estimatedImpactPct: number;
    path: string[];
  }>;
  affectedPortfolios: Array<{
    portfolioId: string;
    portfolioName: string;
    totalImpactPct: number;
    exposedWeightPct: number;
    affectedAssets: Array<{
      assetId: string;
      weightPct: number;
      assetImpactPct: number;
      hop: number;
      path: string[];
    }>;
  }>;
  cypher: string;
  durationMs: number;
}

export interface GraphSageNode {
  id: string;
  name: string;
  sector: string;
  x: number;
  y: number;
  riskScore: number;
  beta: number;
  volatility: number;
}

export interface GraphSagePayload {
  architecture: string;
  embeddingDim: number;
  epochs: number;
  finalLoss: number;
  nodes: GraphSageNode[];
  diversificationPairs: Array<{
    source: string;
    target: string;
    embeddingSimilarity: number;
  }>;
}

export interface InductiveInferResult {
  id: string;
  name: string;
  inductive: boolean;
  retrained: boolean;
  x: number;
  y: number;
  riskScore: number;
  usedNeighbors: string[];
  mostSimilarPeers: Array<{ id: string; name: string; sector: string; embeddingSimilarity: number }>;
  bestDiversificationHedges: Array<{ id: string; name: string; sector: string; embeddingSimilarity: number }>;
  marketStats: {
    lastPrice: number;
    volatility: number;
    annualReturn: number;
    rsi: number;
    beta: number | null;
  };
  dataSource: string;
  correlatedNeighbors: Array<{ id: string; weight: number; pearson: number }>;
}

export interface GraphRagResponse {
  question: string;
  mode: 'llm-grounded' | 'graph-only-fallback';
  providerUsed: string;
  modelUsed: string;
  llmError: string | null;
  matchedEntities: string[];
  highlightedNodeIds: string[];
  retrievedTriplesCount: number;
  cypher: string;
  durationMs: number;
  answer: string;
}

export interface CypherTrace {
  id: string;
  timestamp: string;
  provider: string;
  label: string;
  cypher: string;
  durationMs: number;
  rowCount: number;
  error: string | null;
}

export interface LlmSettings {
  provider: 'gemini' | 'openai' | 'openrouter';
  apiKey: string;
  model: string;
}

export interface DbConfig {
  provider: 'memgraph' | 'auradb' | string;
  uri: string;
  user: string;
  hasPassword: boolean;
}
