import express from 'express';
import { graphClient } from '../db/graphClient.js';
import { seedKnowledgeGraph } from '../db/bootstrap.js';
import { recomputeCorrelations, getLastComputationMeta } from '../services/correlationEngine.js';
import {
  runGraphAlgorithms,
  getDiversificationRecommendations,
  simulateShock,
} from '../services/analyticsService.js';
import {
  trainGraphSage,
  getGraphSageEmbeddings,
  inferNewTickerInductive,
} from '../services/graphSageClient.js';
import { answerGraphRagQuestion } from '../services/graphRagService.js';

export const apiRouter = express.Router();

// Health & active DB status
apiRouter.get('/health', async (_req, res) => {
  try {
    const db = await graphClient.verifyConnectivity();
    res.json({
      status: 'ok',
      db,
      correlations: getLastComputationMeta(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      error: err.message,
      db: { ...graphClient.getConfig(), connected: false },
    });
  }
});

// Get / switch Graph DB provider (Memgraph MAGE <-> Neo4j AuraDB)
apiRouter.get('/config/db', (_req, res) => {
  res.json(graphClient.getConfig());
});

apiRouter.post('/config/db', async (req, res) => {
  try {
    const { provider, uri, user, password, autoSeed = true } = req.body || {};
    const config = await graphClient.reconfigure({ provider, uri, user, password });
    let seedStatus = null;
    if (autoSeed) {
      seedStatus = await seedKnowledgeGraph({ forceReset: false });
      if (seedStatus.seeded) {
        await recomputeCorrelations({ window: '1y' });
      }
    }
    res.json({ connected: true, config, seedStatus });
  } catch (err) {
    res.status(400).json({ connected: false, error: err.message });
  }
});

// Full graph payload for interactive Cytoscape visualization
apiRouter.get('/graph', async (req, res) => {
  try {
    const minCorr = Number(req.query.minCorr ?? 0.45);
    const portfolioId = req.query.portfolioId ? String(req.query.portfolioId) : null;

    const [nodesRes, edgesRes] = await Promise.all([
      graphClient.run(
        `MATCH (n)
         RETURN n.id AS id,
                labels(n)[0] AS type,
                coalesce(n.name, n.title, n.id) AS label,
                properties(n) AS props`,
        {},
        { label: `Fetch Graph Nodes (|r| >= ${minCorr})` }
      ),
      graphClient.run(
        `MATCH (a)-[r]->(b)
         WHERE type(r) <> 'CORRELATED_WITH' OR abs(coalesce(r.pearson, 0)) >= $minCorr
         RETURN a.id AS source,
                b.id AS target,
                type(r) AS type,
                properties(r) AS props`,
        { minCorr },
        { label: `Fetch Graph Edges (|r| >= ${minCorr})` }
      ),
    ]);

    let nodes = nodesRes.rows;
    let edges = edgesRes.rows;

    // Optional portfolio spotlight filter (keeps portfolio + 2-hop neighborhood)
    if (portfolioId && portfolioId !== 'ALL') {
      const keep = new Set([portfolioId]);
      // Hop 1: assets held by portfolio
      for (const e of edges) {
        if (e.source === portfolioId && e.type === 'HOLDS') keep.add(e.target);
      }
      // Hop 2: anything connected to those assets
      const hop1 = new Set(keep);
      for (const e of edges) {
        if (hop1.has(e.source) && e.type !== 'HOLDS') keep.add(e.target);
        if (hop1.has(e.target) && e.type !== 'HOLDS') keep.add(e.source);
      }
      nodes = nodes.filter((n) => keep.has(n.id));
      edges = edges.filter((e) => keep.has(e.source) && keep.has(e.target));
    }

    res.json({
      provider: graphClient.getConfig().provider,
      correlationsMeta: getLastComputationMeta(),
      nodes,
      edges,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Recompute Pearson correlations from Yahoo Finance (3m / 6m / 1y)
apiRouter.post('/correlations/recompute', async (req, res) => {
  try {
    const window = req.body?.window || '1y';
    const meta = await recomputeCorrelations({ window });
    res.json({ ok: true, meta });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Graph algorithms: PageRank, Louvain Communities, Betweenness, Structural Jaccard
apiRouter.get('/algorithms', async (_req, res) => {
  try {
    const data = await runGraphAlgorithms();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Diversification / anti-correlation recommendations for a portfolio
apiRouter.get('/diversification/:portfolioId', async (req, res) => {
  try {
    const data = await getDiversificationRecommendations(req.params.portfolioId);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Domino / Shock propagation simulation
apiRouter.post('/shock', async (req, res) => {
  try {
    const { triggerId, shockPercent = -20, maxHops = 3 } = req.body || {};
    if (!triggerId) {
      return res.status(400).json({ error: 'triggerId is required' });
    }
    const data = await simulateShock({ triggerId, shockPercent, maxHops });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GraphSAGE endpoints
apiRouter.get('/graphsage/embeddings', async (_req, res) => {
  try {
    const data = await getGraphSageEmbeddings();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/graphsage/train', async (_req, res) => {
  try {
    const data = await trainGraphSage();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/graphsage/infer', async (req, res) => {
  try {
    const { symbol } = req.body || {};
    if (!symbol) return res.status(400).json({ error: 'symbol is required' });
    const data = await inferNewTickerInductive(symbol);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GraphRAG natural-language query
apiRouter.post('/graphrag/query', async (req, res) => {
  try {
    const { question } = req.body || {};
    const llmConfig = {
      provider: req.headers['x-llm-provider'] || req.body?.provider,
      apiKey: req.headers['x-llm-api-key'] || req.body?.apiKey,
      model: req.headers['x-llm-model'] || req.body?.model,
    };
    const result = await answerGraphRagQuestion({ question, llmConfig });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Import custom portfolio JSON (compatible with InvestFlow export)
apiRouter.post('/portfolios/import', async (req, res) => {
  try {
    const { name, currency = 'USD', holdings = [] } = req.body || {};
    if (!name || !Array.isArray(holdings) || holdings.length === 0) {
      return res.status(400).json({ error: 'Portfolio name and non-empty holdings[] are required.' });
    }
    const id = `PF_${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 20)}`;
    const total = holdings.reduce((s, h) => s + Number(h.amount || h.weight || 1), 0) || 1;
    const normalized = holdings.map((h) => ({
      symbol: String(h.symbol).trim().toUpperCase(),
      weight: Number(((Number(h.amount || h.weight || 1)) / total).toFixed(4)),
      amount: Number(h.amount || 100),
    }));

    await graphClient.run(
      `MERGE (p:Portfolio {id: $id})
       SET p.name = $name, p.currency = $currency, p.mode = 'Imported', p.nodeType = 'Portfolio'
       WITH p
       UNWIND $holdings AS h
       MERGE (a:Asset {id: h.symbol})
       ON CREATE SET a.symbol = h.symbol, a.name = h.symbol, a.currency = $currency,
                     a.beta = 1.0, a.volatility = 0.25, a.rsi = 50.0, a.nodeType = 'Asset'
       MERGE (p)-[r:HOLDS]->(a)
       SET r.weight = h.weight, r.amount = h.amount`,
      { id, name, currency, holdings: normalized },
      { label: `Import Portfolio: ${name}` }
    );

    await recomputeCorrelations({ window: getLastComputationMeta().window || '1y' });
    res.json({ ok: true, id, name, holdingsCount: normalized.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Live Cypher trace history & custom read-only/interactive Cypher console
apiRouter.get('/cypher/traces', (_req, res) => {
  res.json({
    provider: graphClient.getConfig().provider,
    traces: graphClient.getTraces(),
  });
});

apiRouter.post('/cypher/execute', async (req, res) => {
  try {
    const { cypher } = req.body || {};
    if (!cypher || !cypher.trim()) {
      return res.status(400).json({ error: 'Cypher query is required.' });
    }
    const forbidden = /\b(DROP|DETACH\s+DELETE\s+n\b|SHUTDOWN)\b/i;
    if (forbidden.test(cypher)) {
      return res.status(400).json({ error: 'Destructive global operations are disabled in the console.' });
    }
    const result = await graphClient.run(cypher, {}, { label: 'Interactive Console Query' });
    res.json({
      provider: graphClient.getConfig().provider,
      durationMs: result.durationMs,
      rowCount: result.rows.length,
      rows: result.rows.slice(0, 100),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Reset & reseed graph
apiRouter.post('/admin/reseed', async (_req, res) => {
  try {
    const seedRes = await seedKnowledgeGraph({ forceReset: true });
    const corrRes = await recomputeCorrelations({ window: '1y' });
    res.json({ ok: true, seedRes, corrRes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
