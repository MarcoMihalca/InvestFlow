import { graphClient } from '../db/graphClient.js';
import {
  fetchAssetHistory,
  computeDailyReturns,
  computeAssetStats,
  pearsonCorrelation,
} from './marketService.js';

const GRAPHSAGE_URL = process.env.GRAPHSAGE_URL || 'http://graphsage:8001';

async function buildAssetGraphPayload() {
  const [nodesRes, corrRes, sharedRes] = await Promise.all([
    graphClient.run(
      `MATCH (a:Asset)
       OPTIONAL MATCH (a)-[:IN_SECTOR]->(s:Sector)
       OPTIONAL MATCH (a)-[r]-()
       RETURN a.id AS id,
              a.name AS name,
              coalesce(s.name, 'Other') AS sector,
              coalesce(a.beta, 1.0) AS beta,
              coalesce(a.volatility, 0.25) AS volatility,
              coalesce(a.rsi, 50.0) AS rsi,
              coalesce(a.annualReturn, 0.1) AS annualReturn,
              coalesce(a.marketCapB, 50.0) AS marketCapB,
              count(r) AS degree`,
      {},
      { label: 'GraphSAGE: Extract Asset Feature Matrix' }
    ),
    graphClient.run(
      `MATCH (a:Asset)-[c:CORRELATED_WITH]-(b:Asset)
       WHERE a.id < b.id AND abs(c.pearson) >= 0.35
       RETURN a.id AS source, b.id AS target, abs(c.pearson) AS weight`,
      {},
      { label: 'GraphSAGE: Extract Correlation Adjacency', record: false }
    ),
    graphClient.run(
      `MATCH (a:Asset)-[:IN_SECTOR|DEPENDS_ON]->(shared)<-[:IN_SECTOR|DEPENDS_ON]-(b:Asset)
       WHERE a.id < b.id
       RETURN DISTINCT a.id AS source, b.id AS target, 0.7 AS weight`,
      {},
      { label: 'GraphSAGE: Extract Structural Adjacency', record: false }
    ),
  ]);

  // Merge edges (max weight if duplicate)
  const edgeMap = new Map();
  for (const e of [...corrRes.rows, ...sharedRes.rows]) {
    const key = `${e.source}__${e.target}`;
    const prev = edgeMap.get(key);
    if (!prev || e.weight > prev.weight) {
      edgeMap.set(key, { source: e.source, target: e.target, weight: Number(e.weight || 0.5) });
    }
  }

  return {
    nodes: nodesRes.rows,
    edges: [...edgeMap.values()],
  };
}

export async function trainGraphSage() {
  const payload = await buildAssetGraphPayload();
  const res = await fetch(`${GRAPHSAGE_URL}/train`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GraphSAGE train failed (${res.status}): ${text}`);
  }
  const data = await res.json();

  // Persist predicted riskScore back into Graph DB Asset nodes so Cypher & Canvas can use it!
  if (Array.isArray(data.nodes) && data.nodes.length > 0) {
    await graphClient.run(
      `UNWIND $items AS item
       MATCH (a:Asset {id: item.id})
       SET a.gnnRiskScore = item.riskScore`,
      { items: data.nodes.map((n) => ({ id: n.id, riskScore: n.riskScore })) },
      { label: 'GraphSAGE: Write GNN Risk Scores to Graph DB' }
    );
  }

  return data;
}

export async function getGraphSageEmbeddings() {
  const res = await fetch(`${GRAPHSAGE_URL}/embeddings`);
  if (res.status === 404) {
    return trainGraphSage();
  }
  if (!res.ok) {
    throw new Error(`GraphSAGE service error (${res.status})`);
  }
  return res.json();
}

// Inductive Inference: Add a brand-new ticker (e.g., MSFT, ASML) and infer its embedding & risk WITHOUT retraining!
export async function inferNewTickerInductive(rawSymbol) {
  const symbol = rawSymbol.trim().toUpperCase();
  if (!symbol || !/^[A-Z0-9.\-^]{1,12}$/.test(symbol)) {
    throw new Error('Invalid ticker symbol format.');
  }

  // Fetch new ticker live history + existing assets to find its neighbors via Pearson correlation
  const existingRes = await graphClient.run(
    'MATCH (a:Asset) RETURN a.id AS id, a.symbol AS symbol',
    {},
    { label: `GraphSAGE Inductive: Fetch Peers for ${symbol}`, record: false }
  );
  const peers = existingRes.rows;

  const [newHistory, ...peerHistories] = await Promise.all([
    fetchAssetHistory(symbol),
    ...peers.map((p) => fetchAssetHistory(p.symbol || p.id)),
  ]);

  const spyIdx = peers.findIndex((p) => p.id === 'SPY');
  const spyReturns = spyIdx >= 0 ? computeDailyReturns(peerHistories[spyIdx].closes) : null;
  const newStats = computeAssetStats(newHistory, spyReturns);
  const newReturns = computeDailyReturns(newHistory.closes);

  const neighborCorrs = [];
  for (let i = 0; i < peers.length; i++) {
    if (peers[i].id === symbol) continue;
    const peerRets = computeDailyReturns(peerHistories[i].closes);
    const r = pearsonCorrelation(newReturns, peerRets);
    if (Math.abs(r) >= 0.35) {
      neighborCorrs.push({ id: peers[i].id, weight: Number(Math.abs(r).toFixed(4)), pearson: r });
    }
  }
  neighborCorrs.sort((a, b) => b.weight - a.weight);
  const topNeighbors = neighborCorrs.slice(0, 6);

  const inferPayload = {
    node: {
      id: symbol,
      name: newHistory.name || symbol,
      sector: 'Inductive (Unseen)',
      beta: newStats.beta ?? 1.15,
      volatility: newStats.volatility,
      rsi: newStats.rsi,
      annualReturn: newStats.annualReturn,
      marketCapB: 100.0,
      degree: Math.max(1, topNeighbors.length),
    },
    neighbors: topNeighbors.map((n) => ({ id: n.id, weight: n.weight })),
  };

  const res = await fetch(`${GRAPHSAGE_URL}/infer-node`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(inferPayload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GraphSAGE inductive inference failed (${res.status}): ${text}`);
  }
  const result = await res.json();
  return {
    ...result,
    marketStats: newStats,
    dataSource: newHistory.source,
    correlatedNeighbors: topNeighbors,
  };
}
