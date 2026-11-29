import express from 'express';
import db from '../db.js';
import { requireAuth } from '../auth.js';
import {
  POPULAR_SYMBOLS,
  ensureFreshSymbolHistory,
  fetchYahooHistory,
  formatDateISO,
  lookupAssetName,
  normalizeSymbol,
  setManualPrice,
  todayISO,
} from '../marketService.js';
import {
  computeAssetEvolution,
  computePortfolioOverview,
  validateTransactionsChronologically,
} from '../portfolioEngine.js';

export const portfolioRouter = express.Router();

portfolioRouter.use(requireAuth);

function getOwnedPortfolio(portfolioId, userId) {
  return db
    .prepare('SELECT * FROM portfolios WHERE id = ? AND user_id = ?')
    .get(portfolioId, userId);
}

function formatPortfolioRow(row) {
  if (!row) return null;
  return {
    ...row,
    is_demo: Boolean(row.is_demo),
    initial_cash: Number(row.initial_cash || 0),
  };
}

function getPortfolioTransactions(portfolioId) {
  return db
    .prepare(
      `SELECT id, portfolio_id, symbol, asset_name, type, quantity, price, fee, trade_date, notes, created_at
       FROM transactions
       WHERE portfolio_id = ?
       ORDER BY trade_date ASC, id ASC`
    )
    .all(portfolioId);
}

// Market symbol search
portfolioRouter.get('/market/symbols', (req, res) => {
  const q = String(req.query.q || '').trim().toUpperCase();
  if (!q) {
    return res.json({ symbols: POPULAR_SYMBOLS });
  }
  const filtered = POPULAR_SYMBOLS.filter(
    (s) =>
      s.symbol.includes(q) ||
      s.name.toUpperCase().includes(q) ||
      s.category.toUpperCase().includes(q)
  );
  return res.json({ symbols: filtered });
});

// Live market quote via Yahoo Finance (also caches history for charts)
portfolioRouter.get('/market/quote/:symbol', async (req, res) => {
  const symbol = normalizeSymbol(req.params.symbol);
  if (!symbol || !/^[A-Z0-9._-]{1,16}$/.test(symbol)) {
    return res.status(400).json({ error: 'Simbol invalid.' });
  }

  const live = await fetchYahooHistory(symbol, '1y');
  if (live.ok && live.latestPrice) {
    return res.json({
      symbol,
      price: live.latestPrice,
      currency: live.currency,
      exchange: live.exchange,
      name: live.shortName,
      source: 'live',
    });
  }

  const known = POPULAR_SYMBOLS.find((p) => p.symbol === symbol);
  if (known) {
    return res.json({
      symbol,
      price: known.fallbackPrice,
      currency: null,
      exchange: known.category,
      name: known.name,
      source: 'fallback',
    });
  }

  return res.status(404).json({
    error: `Nu am găsit cotația live pentru ${symbol}. Poți introduce prețul manual.`,
  });
});

// Set manual price for a symbol
portfolioRouter.post('/prices/manual', (req, res) => {
  try {
    const symbol = normalizeSymbol(req.body?.symbol);
    const price = Number(req.body?.price);
    const date = req.body?.date ? String(req.body.date) : todayISO();

    if (!symbol || !/^[A-Z0-9._-]{1,16}$/.test(symbol)) {
      return res.status(400).json({ error: 'Simbol invalid.' });
    }
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Prețul trebuie să fie un număr pozitiv.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Formatul datei trebuie să fie YYYY-MM-DD.' });
    }

    const updated = setManualPrice(symbol, date, price);
    return res.json({ price: updated });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Eroare la salvarea prețului.' });
  }
});

// List user portfolios
portfolioRouter.get('/portfolios', (req, res) => {
  let portfolios = db
    .prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM transactions t WHERE t.portfolio_id = p.id) AS transactions_count
       FROM portfolios p
       WHERE p.user_id = ?
       ORDER BY p.created_at ASC, p.id ASC`
    )
    .all(req.user.id);

  if (portfolios.length === 0) {
    const result = db
      .prepare(
        'INSERT INTO portfolios (user_id, name, currency, description, is_demo, initial_cash) VALUES (?, ?, ?, ?, 0, 0)'
      )
      .run(req.user.id, 'Portofoliu Principal', 'USD', 'Portofoliul meu principal de investiții');
    portfolios = db
      .prepare('SELECT p.*, 0 AS transactions_count FROM portfolios p WHERE p.id = ?')
      .all(result.lastInsertRowid);
  }

  return res.json({ portfolios: portfolios.map(formatPortfolioRow) });
});

// Create portfolio (standard or Mod Demo with virtual budget)
portfolioRouter.post('/portfolios', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const currency = String(req.body?.currency || 'USD').trim().toUpperCase();
  const description = String(req.body?.description || '').trim();
  const isDemo = Boolean(req.body?.is_demo);
  const initialCash = isDemo ? Number(req.body?.initial_cash ?? 10000) : 0;

  if (name.length < 2 || name.length > 80) {
    return res
      .status(400)
      .json({ error: 'Numele portofoliului trebuie să aibă între 2 și 80 caractere.' });
  }
  if (!['USD', 'EUR', 'RON', 'GBP'].includes(currency)) {
    return res.status(400).json({ error: 'Monedă nesuportată. Alege USD, EUR, RON sau GBP.' });
  }
  if (isDemo && (!Number.isFinite(initialCash) || initialCash <= 0)) {
    return res.status(400).json({ error: 'Bugetul virtual inițial trebuie să fie mai mare ca 0.' });
  }

  const result = db
    .prepare(
      'INSERT INTO portfolios (user_id, name, currency, description, is_demo, initial_cash) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, name, currency, description, isDemo ? 1 : 0, isDemo ? initialCash : 0);

  const portfolio = db
    .prepare('SELECT *, 0 AS transactions_count FROM portfolios WHERE id = ?')
    .get(result.lastInsertRowid);

  return res.status(201).json({ portfolio: formatPortfolioRow(portfolio) });
});

// Update portfolio metadata
portfolioRouter.put('/portfolios/:id', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const name = String(req.body?.name ?? portfolio.name).trim();
  const currency = String(req.body?.currency ?? portfolio.currency).trim().toUpperCase();
  const description = String(req.body?.description ?? portfolio.description).trim();
  const isDemo =
    req.body?.is_demo !== undefined ? Boolean(req.body.is_demo) : Boolean(portfolio.is_demo);
  const initialCash = isDemo
    ? Number(req.body?.initial_cash ?? portfolio.initial_cash ?? 10000)
    : 0;

  if (name.length < 2 || name.length > 80) {
    return res
      .status(400)
      .json({ error: 'Numele portofoliului trebuie să aibă între 2 și 80 caractere.' });
  }
  if (!['USD', 'EUR', 'RON', 'GBP'].includes(currency)) {
    return res.status(400).json({ error: 'Monedă nesuportată.' });
  }
  if (isDemo && (!Number.isFinite(initialCash) || initialCash <= 0)) {
    return res.status(400).json({ error: 'Bugetul virtual trebuie să fie mai mare decât 0.' });
  }

  if (isDemo) {
    const existing = getPortfolioTransactions(portfolio.id);
    const check = validateTransactionsChronologically(existing, {
      isDemo: true,
      initialCash,
      currency,
    });
    if (!check.valid) {
      return res.status(400).json({
        error: `Bugetul virtual (${initialCash} ${currency}) nu acoperă tranzacțiile existente. ${check.error}`,
      });
    }
  }

  db.prepare(
    `UPDATE portfolios
     SET name = ?, currency = ?, description = ?, is_demo = ?, initial_cash = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(name, currency, description, isDemo ? 1 : 0, initialCash, portfolio.id, req.user.id);

  const updated = db
    .prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM transactions t WHERE t.portfolio_id = p.id) AS transactions_count
       FROM portfolios p WHERE p.id = ?`
    )
    .get(portfolio.id);

  return res.json({ portfolio: formatPortfolioRow(updated) });
});

// Manage Demo virtual cash (deposit / set / reset)
portfolioRouter.post('/portfolios/:id/demo-cash', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }
  if (!portfolio.is_demo) {
    return res.status(400).json({ error: 'Acest portofoliu nu este în Mod Demo.' });
  }

  const action = String(req.body?.action || '').toLowerCase();
  const amount = Number(req.body?.amount ?? 0);

  if (action === 'reset') {
    const newBudget =
      Number.isFinite(amount) && amount > 0 ? amount : Number(portfolio.initial_cash || 10000);
    const resetTx = db.transaction(() => {
      db.prepare('DELETE FROM transactions WHERE portfolio_id = ?').run(portfolio.id);
      db.prepare(
        "UPDATE portfolios SET initial_cash = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(newBudget, portfolio.id);
    });
    resetTx();
    const updated = db
      .prepare('SELECT *, 0 AS transactions_count FROM portfolios WHERE id = ?')
      .get(portfolio.id);
    return res.json({ portfolio: formatPortfolioRow(updated) });
  }

  if (action === 'deposit') {
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Suma depusă trebuie să fie mai mare decât 0.' });
    }
    const nextInitial = Number(portfolio.initial_cash || 0) + amount;
    db.prepare(
      "UPDATE portfolios SET initial_cash = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextInitial, portfolio.id);

    const updated = db
      .prepare(
        `SELECT p.*,
                (SELECT COUNT(*) FROM transactions t WHERE t.portfolio_id = p.id) AS transactions_count
         FROM portfolios p WHERE p.id = ?`
      )
      .get(portfolio.id);
    return res.json({ portfolio: formatPortfolioRow(updated) });
  }

  if (action === 'set') {
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Bugetul trebuie să fie mai mare decât 0.' });
    }
    const existing = getPortfolioTransactions(portfolio.id);
    const check = validateTransactionsChronologically(existing, {
      isDemo: true,
      initialCash: amount,
      currency: portfolio.currency,
    });
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    db.prepare(
      "UPDATE portfolios SET initial_cash = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(amount, portfolio.id);

    const updated = db
      .prepare(
        `SELECT p.*,
                (SELECT COUNT(*) FROM transactions t WHERE t.portfolio_id = p.id) AS transactions_count
         FROM portfolios p WHERE p.id = ?`
      )
      .get(portfolio.id);
    return res.json({ portfolio: formatPortfolioRow(updated) });
  }

  return res.status(400).json({ error: 'Acțiune invalidă. Folosește deposit, set sau reset.' });
});

// Delete portfolio
portfolioRouter.delete('/portfolios/:id', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  db.prepare('DELETE FROM portfolios WHERE id = ? AND user_id = ?').run(portfolio.id, req.user.id);
  return res.json({ ok: true });
});

// Portfolio overview + evolution + markers
portfolioRouter.get('/portfolios/:id/overview', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const range = String(req.query.range || 'ALL').toUpperCase();
  const txs = getPortfolioTransactions(portfolio.id);
  const overview = computePortfolioOverview(portfolio, txs, range);
  return res.json(overview);
});

// Per-asset evolution + buy/sell markers
portfolioRouter.get('/portfolios/:id/asset/:symbol', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const symbol = normalizeSymbol(req.params.symbol);
  const range = String(req.query.range || 'ALL').toUpperCase();
  const txs = getPortfolioTransactions(portfolio.id);

  const data = computeAssetEvolution(txs, symbol, range);
  if (!data) {
    return res.status(404).json({ error: `Nu există tranzacții pentru activul ${symbol}.` });
  }
  return res.json(data);
});

// Add transaction (BUY or SELL) — auto-syncs live Yahoo Finance history for the symbol!
portfolioRouter.post('/portfolios/:id/transactions', async (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const symbol = normalizeSymbol(req.body?.symbol);
  const assetName = String(req.body?.asset_name || '').trim() || lookupAssetName(symbol);
  const type = String(req.body?.type || '').toUpperCase();
  const quantity = Number(req.body?.quantity);
  const price = Number(req.body?.price);
  const fee = Number(req.body?.fee || 0);
  const tradeDate = String(req.body?.trade_date || '').trim();
  const notes = String(req.body?.notes || '').trim();

  if (!symbol || !/^[A-Z0-9._-]{1,16}$/.test(symbol)) {
    return res
      .status(400)
      .json({ error: 'Simbolul trebuie să conțină 1-16 caractere (litere, cifre, ., _, -).' });
  }
  if (!['BUY', 'SELL'].includes(type)) {
    return res
      .status(400)
      .json({ error: 'Tipul tranzacției trebuie să fie BUY (Cumpărare) sau SELL (Vânzare).' });
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ error: 'Cantitatea trebuie să fie mai mare decât 0.' });
  }
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'Prețul unitar trebuie să fie mai mare decât 0.' });
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return res.status(400).json({ error: 'Comisionul nu poate fi negativ.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
    return res.status(400).json({ error: 'Data tranzacției este obligatorie (YYYY-MM-DD).' });
  }

  const existing = getPortfolioTransactions(portfolio.id);
  const candidate = {
    id: Number.MAX_SAFE_INTEGER,
    symbol,
    asset_name: assetName,
    type,
    quantity,
    price,
    fee,
    trade_date: tradeDate,
    notes,
  };

  const validation = validateTransactionsChronologically([...existing, candidate], {
    isDemo: Boolean(portfolio.is_demo),
    initialCash: Number(portfolio.initial_cash || 0),
    currency: portfolio.currency,
  });
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const result = db
    .prepare(
      `INSERT INTO transactions (portfolio_id, symbol, asset_name, type, quantity, price, fee, trade_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(portfolio.id, symbol, assetName, type, quantity, price, fee, tradeDate, notes);

  // Auto-sync live Yahoo Finance price history so charts have real data immediately
  await ensureFreshSymbolHistory(symbol).catch(() => {});

  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ transaction: tx });
});

// Edit transaction
portfolioRouter.put('/portfolios/:id/transactions/:txId', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const txId = Number(req.params.txId);
  const currentTx = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND portfolio_id = ?')
    .get(txId, portfolio.id);

  if (!currentTx) {
    return res.status(404).json({ error: 'Tranzacția nu a fost găsită.' });
  }

  const symbol = normalizeSymbol(req.body?.symbol ?? currentTx.symbol);
  const assetName =
    String(req.body?.asset_name ?? currentTx.asset_name).trim() || lookupAssetName(symbol);
  const type = String(req.body?.type ?? currentTx.type).toUpperCase();
  const quantity = Number(req.body?.quantity ?? currentTx.quantity);
  const price = Number(req.body?.price ?? currentTx.price);
  const fee = Number(req.body?.fee ?? currentTx.fee);
  const tradeDate = String(req.body?.trade_date ?? currentTx.trade_date).trim();
  const notes = String(req.body?.notes ?? currentTx.notes).trim();

  if (!symbol || !/^[A-Z0-9._-]{1,16}$/.test(symbol)) {
    return res.status(400).json({ error: 'Simbol invalid.' });
  }
  if (!['BUY', 'SELL'].includes(type)) {
    return res.status(400).json({ error: 'Tip tranzacție invalid.' });
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ error: 'Cantitatea trebuie să fie > 0.' });
  }
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'Prețul trebuie să fie > 0.' });
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return res.status(400).json({ error: 'Comisionul nu poate fi negativ.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
    return res.status(400).json({ error: 'Data tranzacției este invalidă.' });
  }

  const existing = getPortfolioTransactions(portfolio.id);
  const updatedList = existing.map((item) =>
    item.id === txId
      ? {
          ...item,
          symbol,
          asset_name: assetName,
          type,
          quantity,
          price,
          fee,
          trade_date: tradeDate,
          notes,
        }
      : item
  );

  const validation = validateTransactionsChronologically(updatedList, {
    isDemo: Boolean(portfolio.is_demo),
    initialCash: Number(portfolio.initial_cash || 0),
    currency: portfolio.currency,
  });
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  db.prepare(
    `UPDATE transactions
     SET symbol = ?, asset_name = ?, type = ?, quantity = ?, price = ?, fee = ?, trade_date = ?, notes = ?
     WHERE id = ? AND portfolio_id = ?`
  ).run(symbol, assetName, type, quantity, price, fee, tradeDate, notes, txId, portfolio.id);

  const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId);
  return res.json({ transaction: updated });
});

// Delete transaction
portfolioRouter.delete('/portfolios/:id/transactions/:txId', (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const txId = Number(req.params.txId);
  const existing = getPortfolioTransactions(portfolio.id);
  if (!existing.some((t) => t.id === txId)) {
    return res.status(404).json({ error: 'Tranzacția nu a fost găsită.' });
  }

  const remaining = existing.filter((t) => t.id !== txId);
  const validation = validateTransactionsChronologically(remaining, {
    isDemo: Boolean(portfolio.is_demo),
    initialCash: Number(portfolio.initial_cash || 0),
    currency: portfolio.currency,
  });
  if (!validation.valid) {
    return res.status(400).json({
      error: `Nu poți șterge această tranzacție deoarece ar invalida istoricul ulterior. ${validation.error}`,
    });
  }

  db.prepare('DELETE FROM transactions WHERE id = ? AND portfolio_id = ?').run(txId, portfolio.id);
  return res.json({ ok: true });
});

// Sync live Yahoo Finance prices for all symbols in portfolio
portfolioRouter.post('/portfolios/:id/sync-prices', async (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const symbols = db
    .prepare('SELECT DISTINCT symbol FROM transactions WHERE portfolio_id = ?')
    .all(portfolio.id)
    .map((r) => r.symbol);

  const results = [];
  for (const sym of symbols) {
    const r = await fetchYahooHistory(sym, '2y');
    results.push({ symbol: sym, ...r });
  }

  return res.json({ synced: results });
});

// Seed realistic demo transactions + auto-sync real Yahoo Finance history!
portfolioRouter.post('/portfolios/:id/seed-demo', async (req, res) => {
  const portfolio = getOwnedPortfolio(Number(req.params.id), req.user.id);
  if (!portfolio) {
    return res.status(404).json({ error: 'Portofoliul nu a fost găsit.' });
  }

  const daysAgo = (n) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - n);
    return formatDateISO(d);
  };

  // If portfolio currency is RON, seed Romanian BVB stocks; otherwise US/global stocks!
  const isRon = portfolio.currency === 'RON';
  const demoRows = isRon
    ? [
        ['TLV.RO', 'Banca Transilvania S.A.', 'BUY', 120, 29.5, 5, daysAgo(210), 'Intrare inițială BVB - TLV'],
        ['H2O.RO', 'Hidroelectrica S.A.', 'BUY', 25, 132.0, 5, daysAgo(185), 'Dividende & energie verde'],
        ['SNP.RO', 'OMV Petrom S.A.', 'BUY', 2500, 0.78, 4, daysAgo(155), 'Expunere energie BVB'],
        ['SNG.RO', 'Romgaz S.A.', 'BUY', 150, 12.4, 4, daysAgo(125), 'Poziție Romgaz'],
        ['TLV.RO', 'Banca Transilvania S.A.', 'SELL', 40, 34.2, 5, daysAgo(75), 'Marcare parțială profit TLV'],
        ['BRD.RO', 'BRD - Groupe Société Générale', 'BUY', 80, 24.5, 4, daysAgo(45), 'Diversificare bancar'],
        ['H2O.RO', 'Hidroelectrica S.A.', 'BUY', 10, 165.0, 5, daysAgo(18), 'Suplimentare poziție H2O'],
      ]
    : [
        ['AAPL', 'Apple Inc.', 'BUY', 15, 210.5, 2.5, daysAgo(220), 'Intrare inițială poziție Apple'],
        ['MSFT', 'Microsoft Corporation', 'BUY', 8, 405.0, 3.0, daysAgo(200), 'Achiziție pe termen lung'],
        ['NVDA', 'NVIDIA Corporation', 'BUY', 30, 118.4, 2.5, daysAgo(180), 'Expunere AI & semiconductori'],
        ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 10, 545.2, 1.5, daysAgo(160), 'Core ETF S&P 500'],
        ['AAPL', 'Apple Inc.', 'BUY', 10, 224.0, 2.0, daysAgo(135), 'DCA suplimentare poziție'],
        ['NVDA', 'NVIDIA Corporation', 'SELL', 10, 142.8, 2.5, daysAgo(105), 'Marcare parțială profit'],
        ['BTC-USD', 'Bitcoin USD', 'BUY', 0.05, 76400.0, 12.0, daysAgo(90), 'Diversificare crypto'],
        ['MSFT', 'Microsoft Corporation', 'BUY', 4, 425.5, 2.0, daysAgo(70), 'Consolidare pe corecție'],
        ['AAPL', 'Apple Inc.', 'SELL', 7, 248.0, 2.0, daysAgo(48), 'Rebalansare portofoliu'],
        ['NVDA', 'NVIDIA Corporation', 'BUY', 12, 134.5, 2.0, daysAgo(30), 'Reintrare pe corecție tehnică'],
        ['BTC-USD', 'Bitcoin USD', 'SELL', 0.02, 92500.0, 8.0, daysAgo(14), 'Marcare parțială profit crypto'],
        ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 5, 592.0, 1.5, daysAgo(6), 'Contribuție lunară ETF'],
      ];

  const insertTx = db.prepare(
    `INSERT INTO transactions (portfolio_id, symbol, asset_name, type, quantity, price, fee, trade_date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const runSeed = db.transaction(() => {
    const existingCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM transactions WHERE portfolio_id = ?')
      .get(portfolio.id).cnt;
    if (existingCount > 0 && req.body?.replace === true) {
      db.prepare('DELETE FROM transactions WHERE portfolio_id = ?').run(portfolio.id);
    } else if (existingCount > 0) {
      return { inserted: 0, skipped: true };
    }

    // If demo mode with cash, ensure initial_cash covers the seeded buys comfortably
    if (portfolio.is_demo) {
      const totalBuyCost = demoRows
        .filter((r) => r[2] === 'BUY')
        .reduce((acc, r) => acc + r[3] * r[4] + r[5], 0);
      if (Number(portfolio.initial_cash || 0) < totalBuyCost * 1.15) {
        const bumped = Math.ceil((totalBuyCost * 1.25) / 1000) * 1000;
        db.prepare('UPDATE portfolios SET initial_cash = ? WHERE id = ?').run(bumped, portfolio.id);
      }
    }

    for (const row of demoRows) {
      insertTx.run(portfolio.id, ...row);
    }
    return { inserted: demoRows.length, skipped: false };
  });

  const outcome = runSeed();

  // Immediately pull real live Yahoo Finance history for all seeded symbols
  if (outcome.inserted > 0) {
    const uniqueSymbols = [...new Set(demoRows.map((r) => r[0]))];
    await Promise.all(uniqueSymbols.map((s) => fetchYahooHistory(s, '2y').catch(() => null)));
  }

  return res.status(201).json(outcome);
});
