import { graphClient } from '../db/graphClient.js';

// Clean JS PageRank + Louvain-style label propagation fallback (used on Neo4j AuraDB Free where MAGE isn't installed)
function computeJsGraphAlgorithms(nodes, edges) {
  const ids = nodes.map((n) => n.id);
  const adj = new Map(ids.map((id) => [id, []]));

  for (const e of edges) {
    if (adj.has(e.source) && adj.has(e.target)) {
      const w = Math.abs(e.weight ?? e.pearson ?? e.criticality ?? 0.5) || 0.5;
      adj.get(e.source).push({ to: e.target, w });
      adj.get(e.target).push({ to: e.source, w });
    }
  }

  // PageRank (25 iterations)
  const N = Math.max(1, ids.length);
  const damping = 0.85;
  let pr = new Map(ids.map((id) => [id, 1 / N]));
  for (let iter = 0; iter < 25; iter++) {
    const next = new Map(ids.map((id) => [id, (1 - damping) / N]));
    for (const id of ids) {
      const neighbors = adj.get(id) || [];
      const totalW = neighbors.reduce((s, x) => s + x.w, 0);
      if (totalW > 0) {
        const share = (damping * pr.get(id)) / totalW;
        for (const nb of neighbors) {
          next.set(nb.to, next.get(nb.to) + share * nb.w);
        }
      }
    }
    pr = next;
  }

  // Weighted Label Propagation (community detection)
  const comm = new Map(ids.map((id, idx) => [id, idx]));
  for (let iter = 0; iter < 15; iter++) {
    let changed = false;
    for (const id of ids) {
      const neighbors = adj.get(id) || [];
      if (neighbors.length === 0) continue;
      const scores = new Map();
      for (const nb of neighbors) {
        const c = comm.get(nb.to);
        scores.set(c, (scores.get(c) || 0) + nb.w);
      }
      let bestC = comm.get(id);
      let bestS = -1;
      for (const [c, s] of scores.entries()) {
        if (s > bestS) {
          bestS = s;
          bestC = c;
        }
      }
      if (bestC !== comm.get(id)) {
        comm.set(id, bestC);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Normalize community IDs to 0..k-1
  const uniqueComms = [...new Set(comm.values())];
  const commIdx = new Map(uniqueComms.map((c, i) => [c, i]));

  // Approximate Betweenness via unweighted BFS (fast for <200 nodes)
  const betweenness = new Map(ids.map((id) => [id, 0]));
  for (const s of ids) {
    const stack = [];
    const pred = new Map(ids.map((id) => [id, []]));
    const sigma = new Map(ids.map((id) => [id, 0]));
    const dist = new Map(ids.map((id) => [id, -1]));
    sigma.set(s, 1);
    dist.set(s, 0);
    const queue = [s];

    while (queue.length > 0) {
      const v = queue.shift();
      stack.push(v);
      for (const nb of adj.get(v) || []) {
        const w = nb.to;
        if (dist.get(w) < 0) {
          queue.push(w);
          dist.set(w, dist.get(v) + 1);
        }
        if (dist.get(w) === dist.get(v) + 1) {
          sigma.set(w, sigma.get(w) + sigma.get(v));
          pred.get(w).push(v);
        }
      }
    }

    const delta = new Map(ids.map((id) => [id, 0]));
    while (stack.length > 0) {
      const w = stack.pop();
      for (const v of pred.get(w)) {
        const contrib = (sigma.get(v) / Math.max(1, sigma.get(w))) * (1 + delta.get(w));
        delta.set(v, delta.get(v) + contrib);
      }
      if (w !== s) {
        betweenness.set(w, betweenness.get(w) + delta.get(w));
      }
    }
  }

  const maxBet = Math.max(1e-9, ...betweenness.values());
  const metrics = {};
  for (const id of ids) {
    metrics[id] = {
      pagerank: Number((pr.get(id) || 0).toFixed(5)),
      community: commIdx.get(comm.get(id)) ?? 0,
      betweenness: Number(((betweenness.get(id) || 0) / maxBet).toFixed(4)),
    };
  }
  return metrics;
}

export async function runGraphAlgorithms() {
  const provider = graphClient.getConfig().provider;
  const metrics = {};
  let engine = 'App-Side Graph Analytics (AuraDB Compatible)';

  if (provider === 'memgraph') {
    try {
      const [prRes, commRes, betRes] = await Promise.all([
        graphClient.run(
          `CALL pagerank.get() YIELD node, rank
           RETURN node.id AS id, rank`,
          {},
          { label: 'Memgraph MAGE: PageRank' }
        ),
        graphClient.run(
          `CALL community_detection.get() YIELD node, community_id
           RETURN node.id AS id, community_id`,
          {},
          { label: 'Memgraph MAGE: Louvain Community Detection' }
        ),
        graphClient.run(
          `CALL betweenness_centrality.get() YIELD node, betweenness_centrality
           RETURN node.id AS id, betweenness_centrality AS betweenness`,
          {},
          { label: 'Memgraph MAGE: Betweenness Centrality' }
        ),
      ]);

      for (const r of prRes.rows) {
        if (!r.id) continue;
        metrics[r.id] = { ...(metrics[r.id] || {}), pagerank: Number((r.rank || 0).toFixed(5)) };
      }
      for (const r of commRes.rows) {
        if (!r.id) continue;
        metrics[r.id] = { ...(metrics[r.id] || {}), community: r.community_id ?? 0 };
      }
      const maxBet = Math.max(1e-9, ...betRes.rows.map((r) => r.betweenness || 0));
      for (const r of betRes.rows) {
        if (!r.id) continue;
        metrics[r.id] = {
          ...(metrics[r.id] || {}),
          betweenness: Number(((r.betweenness || 0) / maxBet).toFixed(4)),
        };
      }
      engine = 'Memgraph MAGE Native (C++ In-Memory)';
    } catch {
      // Fallback gracefully if MAGE module call fails
    }
  }

  if (Object.keys(metrics).length === 0) {
    const [nodesRes, edgesRes] = await Promise.all([
      graphClient.run('MATCH (n) RETURN n.id AS id', {}, { label: 'Fetch Nodes for Analytics', record: false }),
      graphClient.run(
        'MATCH (a)-[r]->(b) RETURN a.id AS source, b.id AS target, r.pearson AS pearson, r.criticality AS criticality, r.weight AS weight',
        {},
        { label: 'Fetch Edges for Analytics', record: false }
      ),
    ]);
    Object.assign(metrics, computeJsGraphAlgorithms(nodesRes.rows, edgesRes.rows));
  }

  // Structural Jaccard similarity between Assets via pure Cypher (runs natively on BOTH Memgraph & AuraDB!)
  const jaccardRes = await graphClient.run(
    `MATCH (a:Asset)-[:IN_SECTOR|DEPENDS_ON|LOCATED_IN]->(shared)<-[:IN_SECTOR|DEPENDS_ON|LOCATED_IN]-(b:Asset)
     WHERE a.id < b.id
     WITH a, b, count(DISTINCT shared) AS intersection
     MATCH (a)-[:IN_SECTOR|DEPENDS_ON|LOCATED_IN]->(na)
     WITH a, b, intersection, count(DISTINCT na) AS degA
     MATCH (b)-[:IN_SECTOR|DEPENDS_ON|LOCATED_IN]->(nb)
     WITH a, b, intersection, degA, count(DISTINCT nb) AS degB
     WITH a.id AS source, b.id AS target,
          toFloat(intersection) / (degA + degB - intersection) AS jaccard,
          intersection AS sharedNodes
     WHERE jaccard > 0
     RETURN source, target, round(jaccard * 1000) / 1000.0 AS jaccard, sharedNodes
     ORDER BY jaccard DESC
     LIMIT 25`,
    {},
    { label: 'Cypher: Structural Jaccard Similarity' }
  );

  return {
    engine,
    provider,
    nodeMetrics: metrics,
    structuralSimilarity: jaccardRes.rows,
  };
}

export async function getDiversificationRecommendations(portfolioId) {
  const cypher = `
    MATCH (p:Portfolio {id: $portfolioId})-[:HOLDS]->(held:Asset)
    WITH p, collect(DISTINCT held) AS heldAssets
    MATCH (candidate:Asset)
    WHERE NOT candidate IN heldAssets
    OPTIONAL MATCH (candidate)-[c:CORRELATED_WITH]-(h:Asset)
    WHERE h IN heldAssets
    WITH candidate,
         avg(coalesce(c.pearson, 0.0)) AS avgCorrelation,
         min(coalesce(c.pearson, 0.0)) AS minCorrelation,
         count(c) AS linkedCount
    OPTIONAL MATCH (candidate)-[:IN_SECTOR]->(sec:Sector)
    RETURN candidate.id AS id,
           candidate.name AS name,
           sec.name AS sector,
           round(avgCorrelation * 1000) / 1000.0 AS avgCorrelation,
           round(minCorrelation * 1000) / 1000.0 AS minCorrelation,
           candidate.volatility AS volatility,
           candidate.beta AS beta
    ORDER BY avgCorrelation ASC
    LIMIT 6
  `;
  const res = await graphClient.run(
    cypher,
    { portfolioId },
    { label: `Cypher: Diversification Candidates for ${portfolioId}` }
  );
  return { portfolioId, recommendations: res.rows, cypher: cypher.trim(), durationMs: res.durationMs };
}

export async function simulateShock({ triggerId, shockPercent = -20, maxHops = 3 }) {
  const hops = Math.max(1, Math.min(3, Number(maxHops) || 3));
  const cypher = `
    MATCH (start {id: $triggerId})
    MATCH path = (start)-[rels*1..${hops}]-(target)
    WHERE target.id <> start.id
    WITH target, path, rels, length(path) AS hop
    RETURN target.id AS targetId,
           target.name AS targetName,
           labels(target)[0] AS targetType,
           hop,
           [n IN nodes(path) | n.id] AS pathNodes,
           [r IN rels | {
             type: type(r),
             weight: coalesce(r.criticality, r.weight, r.pearson, 0.65)
           }] AS pathRels
    LIMIT 400
  `;

  const res = await graphClient.run(
    cypher,
    { triggerId },
    { label: `Shock Propagation (${triggerId}, ${shockPercent}%, ${hops} hops)` }
  );

  // Aggregate strongest contagion path per target node
  const impactByNode = new Map();
  impactByNode.set(triggerId, {
    nodeId: triggerId,
    hop: 0,
    estimatedImpactPct: Number(shockPercent),
    path: [triggerId],
  });

  const hopDecay = [1.0, 0.78, 0.52, 0.32];

  for (const row of res.rows) {
    let transmission = hopDecay[row.hop] ?? 0.25;
    let sign = 1;

    for (const rel of row.pathRels || []) {
      const w = Number(rel.weight);
      if (rel.type === 'CORRELATED_WITH') {
        if (w < 0) sign *= -1; // Negative correlation acts as a hedge!
        transmission *= Math.min(1, Math.abs(w));
      } else if (rel.type === 'DEPENDS_ON' || rel.type === 'IMPACTS') {
        if (w < 0) sign *= -1;
        transmission *= Math.min(1, Math.abs(w));
      } else if (rel.type === 'HOLDS') {
        transmission *= Math.min(1, Math.max(0.1, Math.abs(w)));
      } else {
        transmission *= 0.75;
      }
    }

    const impactPct = Number((shockPercent * transmission * sign).toFixed(2));
    const existing = impactByNode.get(row.targetId);
    if (!existing || Math.abs(impactPct) > Math.abs(existing.estimatedImpactPct)) {
      impactByNode.set(row.targetId, {
        nodeId: row.targetId,
        name: row.targetName || row.targetId,
        type: row.targetType || 'Node',
        hop: row.hop,
        estimatedImpactPct: impactPct,
        path: row.pathNodes,
      });
    }
  }

  // Compute exact weighted portfolio drawdown from affected held assets
  const pfRes = await graphClient.run(
    `MATCH (p:Portfolio)-[h:HOLDS]->(a:Asset)
     RETURN p.id AS portfolioId, p.name AS portfolioName, a.id AS assetId, h.weight AS weight`,
    {},
    { label: 'Calculate Portfolio Exposure', record: false }
  );

  const pfMap = new Map();
  for (const row of pfRes.rows) {
    if (!pfMap.has(row.portfolioId)) {
      pfMap.set(row.portfolioId, {
        portfolioId: row.portfolioId,
        portfolioName: row.portfolioName,
        totalImpactPct: 0,
        exposedWeightPct: 0,
        affectedAssets: [],
      });
    }
    const pf = pfMap.get(row.portfolioId);
    const assetImpact = impactByNode.get(row.assetId);
    if (assetImpact && Math.abs(assetImpact.estimatedImpactPct) >= 0.5) {
      const weighted = assetImpact.estimatedImpactPct * (row.weight || 0);
      pf.totalImpactPct += weighted;
      pf.exposedWeightPct += (row.weight || 0) * 100;
      pf.affectedAssets.push({
        assetId: row.assetId,
        weightPct: Math.round((row.weight || 0) * 100),
        assetImpactPct: assetImpact.estimatedImpactPct,
        hop: assetImpact.hop,
        path: assetImpact.path,
      });
    }
  }

  const affectedPortfolios = [...pfMap.values()]
    .map((p) => ({
      ...p,
      totalImpactPct: Number(p.totalImpactPct.toFixed(2)),
      exposedWeightPct: Math.round(p.exposedWeightPct),
    }))
    .sort((a, b) => Math.abs(b.totalImpactPct) - Math.abs(a.totalImpactPct));

  const affectedNodes = [...impactByNode.values()].sort(
    (a, b) => Math.abs(b.estimatedImpactPct) - Math.abs(a.estimatedImpactPct)
  );

  return {
    triggerId,
    shockPercent,
    maxHops: hops,
    affectedNodes,
    affectedPortfolios,
    cypher: cypher.trim(),
    durationMs: res.durationMs,
  };
}
