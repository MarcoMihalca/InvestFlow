import type {
  AlgorithmsPayload,
  CypherTrace,
  DbConfig,
  DiversificationCandidate,
  GraphPayload,
  GraphRagResponse,
  GraphSagePayload,
  InductiveInferResult,
  LlmSettings,
  ShockResult,
} from './types';

const BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getHealth: () => request<{ status: string; db: any; correlations: any }>('/health'),

  getDbConfig: () => request<DbConfig>('/config/db'),

  updateDbConfig: (payload: {
    provider: string;
    uri: string;
    user: string;
    password: string;
    autoSeed?: boolean;
  }) =>
    request<{ connected: boolean; config: DbConfig }>('/config/db', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getGraph: (minCorr: number, portfolioId: string) =>
    request<GraphPayload>(
      `/graph?minCorr=${encodeURIComponent(minCorr)}&portfolioId=${encodeURIComponent(portfolioId)}`
    ),

  recomputeCorrelations: (window: '3m' | '6m' | '1y') =>
    request<{ ok: boolean; meta: any }>('/correlations/recompute', {
      method: 'POST',
      body: JSON.stringify({ window }),
    }),

  getAlgorithms: () => request<AlgorithmsPayload>('/algorithms'),

  getDiversification: (portfolioId: string) =>
    request<{ portfolioId: string; recommendations: DiversificationCandidate[]; cypher: string }>(
      `/diversification/${encodeURIComponent(portfolioId)}`
    ),

  simulateShock: (triggerId: string, shockPercent: number, maxHops: number) =>
    request<ShockResult>('/shock', {
      method: 'POST',
      body: JSON.stringify({ triggerId, shockPercent, maxHops }),
    }),

  getGraphSageEmbeddings: () => request<GraphSagePayload>('/graphsage/embeddings'),

  trainGraphSage: () => request<GraphSagePayload>('/graphsage/train', { method: 'POST' }),

  inferGraphSageNode: (symbol: string) =>
    request<InductiveInferResult>('/graphsage/infer', {
      method: 'POST',
      body: JSON.stringify({ symbol }),
    }),

  queryGraphRag: (question: string, llm: LlmSettings) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (llm.provider) headers['x-llm-provider'] = llm.provider;
    if (llm.apiKey) headers['x-llm-api-key'] = llm.apiKey;
    if (llm.model) headers['x-llm-model'] = llm.model;
    return request<GraphRagResponse>('/graphrag/query', {
      method: 'POST',
      headers,
      body: JSON.stringify({ question }),
    });
  },

  importPortfolio: (payload: {
    name: string;
    currency: string;
    holdings: Array<{ symbol: string; amount: number }>;
  }) =>
    request<{ ok: boolean; id: string; name: string }>('/portfolios/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCypherTraces: () => request<{ provider: string; traces: CypherTrace[] }>('/cypher/traces'),

  executeCypher: (cypher: string) =>
    request<{ provider: string; durationMs: number; rowCount: number; rows: any[] }>('/cypher/execute', {
      method: 'POST',
      body: JSON.stringify({ cypher }),
    }),
};
