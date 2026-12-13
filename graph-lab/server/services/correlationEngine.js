import { graphClient } from '../db/graphClient.js';
import {
  fetchAssetHistory,
  computeDailyReturns,
  computeAssetStats,
  pearsonCorrelation,
} from './marketService.js';

const WINDOW_DAYS = {
  '3m': 63,
  '6m': 126,
  '1y': 252,
};

let lastComputationMeta = {
  window: '1y',
  computedAt: null,
  liveCount: 0,
  fallbackCount: 0,
  edgesWritten: 0,
};

export function getLastComputationMeta() {
  return lastComputationMeta;
}

export async function recomputeCorrelations({ window = '1y', minAbsWrite = 0.2 } = {}) {
  const safeWindow = WINDOW_DAYS[window] ? window : '1y';
  const lookback = WINDOW_DAYS[safeWindow];

  const assetsRes = await graphClient.run(
    'MATCH (a:Asset) RETURN a.id AS id, a.symbol AS symbol, a.beta AS beta',
    {},
    { label: 'Fetch Assets for Correlation Matrix', record: false }
  );
  const assets = assetsRes.rows;
  if (assets.length < 2) {
    return { edgesWritten: 0, window: safeWindow };
  }

  // Fetch price histories in parallel batches
  const histories = await Promise.all(
    assets.map((a) => fetchAssetHistory(a.symbol || a.id))
  );

  const historyMap = new Map();
  let liveCount = 0;
  let fallbackCount = 0;

  for (let i = 0; i < assets.length; i++) {
    const h = histories[i];
    if (h.source === 'yahoo-finance-live') liveCount++;
    else fallbackCount++;
    historyMap.set(assets[i].id, h);
  }

  const spyHistory = historyMap.get('SPY');
  const spyReturns = spyHistory ? computeDailyReturns(spyHistory.closes) : null;

  // Update asset node metrics in Graph DB
  const statUpdates = assets.map((a) => {
    const h = historyMap.get(a.id);
    const stats = computeAssetStats(h, spyReturns);
    return {
      id: a.id,
      lastPrice: stats.lastPrice,
      volatility: stats.volatility,
      annualReturn: stats.annualReturn,
      rsi: stats.rsi,
      beta: stats.beta ?? a.beta ?? 1.0,
      dataSource: h.source,
    };
  });

  await graphClient.run(
    `UNWIND $updates AS u
     MATCH (a:Asset {id: u.id})
     SET a.lastPrice = u.lastPrice,
         a.volatility = u.volatility,
         a.annualReturn = u.annualReturn,
         a.rsi = u.rsi,
         a.beta = u.beta,
         a.dataSource = u.dataSource`,
    { updates: statUpdates },
    { label: `Update Asset Market Metrics (${safeWindow})` }
  );

  // Align returns by date (or tail slice for fallback) and compute pairwise Pearson correlations
  const returnSeries = new Map();
  for (const a of assets) {
    const h = historyMap.get(a.id);
    const rets = computeDailyReturns(h.closes).slice(-lookback);
    returnSeries.set(a.id, rets);
  }

  const corrEdges = [];
  for (let i = 0; i < assets.length; i++) {
    for (let j = i + 1; j < assets.length; j++) {
      const a = assets[i];
      const b = assets[j];
      const r = pearsonCorrelation(returnSeries.get(a.id), returnSeries.get(b.id));
      const absR = Math.abs(r);
      if (absR >= minAbsWrite) {
        corrEdges.push({
          source: a.id,
          target: b.id,
          pearson: r,
          absPearson: Number(absR.toFixed(4)),
          polarity: r >= 0 ? 'positive' : 'negative',
          window: safeWindow,
        });
      }
    }
  }

  // Replace CORRELATED_WITH edges for this window cleanly
  await graphClient.run(
    `MATCH (:Asset)-[r:CORRELATED_WITH]->(:Asset) DELETE r`,
    {},
    { label: 'Clear Previous CORRELATED_WITH Edges', record: false }
  );

  if (corrEdges.length > 0) {
    await graphClient.run(
      `UNWIND $edges AS e
       MATCH (a:Asset {id: e.source})
       MATCH (b:Asset {id: e.target})
       MERGE (a)-[r:CORRELATED_WITH]->(b)
       SET r.pearson = e.pearson,
           r.absPearson = e.absPearson,
           r.polarity = e.polarity,
           r.window = e.window`,
      { edges: corrEdges },
      { label: `Write ${corrEdges.length} CORRELATED_WITH Edges (${safeWindow})` }
    );
  }

  lastComputationMeta = {
    window: safeWindow,
    computedAt: new Date().toISOString(),
    liveCount,
    fallbackCount,
    edgesWritten: corrEdges.length,
  };

  return lastComputationMeta;
}
