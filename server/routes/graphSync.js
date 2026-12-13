import express from 'express';
import db from '../db.js';

export const graphSyncRouter = express.Router();

const GRAPH_LAB_URL = process.env.GRAPH_LAB_URL || 'http://graph-lab:3001';

// Syncs a portfolio's current net SQLite holdings into the Graph Lab (Memgraph / AuraDB)
graphSyncRouter.post('/graph-sync/:portfolioId', async (req, res) => {
  try {
    const portfolioId = Number(req.params.portfolioId);
    const portfolio = db
      .prepare('SELECT id, name, currency FROM portfolios WHERE id = ?')
      .get(portfolioId);

    if (!portfolio) {
      return res.status(404).json({ error: 'Portofoliu inexistent.' });
    }

    const txs = db
      .prepare('SELECT symbol, type, quantity, price FROM transactions WHERE portfolio_id = ?')
      .all(portfolioId);

    const netBySymbol = new Map();
    for (const tx of txs) {
      const prev = netBySymbol.get(tx.symbol) || { qty: 0, lastPrice: tx.price || 1 };
      const delta = tx.type === 'BUY' ? Number(tx.quantity) : -Number(tx.quantity);
      netBySymbol.set(tx.symbol, {
        qty: prev.qty + delta,
        lastPrice: Number(tx.price) || prev.lastPrice,
      });
    }

    const holdings = [];
    for (const [symbol, info] of netBySymbol.entries()) {
      if (info.qty > 1e-6) {
        holdings.push({
          symbol,
          amount: Number((info.qty * info.lastPrice).toFixed(2)),
        });
      }
    }

    if (holdings.length === 0) {
      return res.json({ synced: false, message: 'No active holdings to sync.' });
    }

    const resp = await fetch(`${GRAPH_LAB_URL}/api/portfolios/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: portfolio.name,
        currency: portfolio.currency || 'USD',
        holdings,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(502).json({ synced: false, error: data.error || 'Graph Lab sync failed' });
    }

    return res.json({ synced: true, graphPortfolio: data });
  } catch (err) {
    return res.status(502).json({ synced: false, error: err.message });
  }
});
