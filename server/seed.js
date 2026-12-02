import bcrypt from 'bcryptjs';
import db from './db.js';
import { formatDateISO } from './marketService.js';
import { calculateAutoFee } from './portfolioEngine.js';

export const TEST_ACCOUNT = {
  name: 'Cont Demo InvestFlow',
  email: 'demo@investflow.ro',
  password: 'demo1234',
};

function daysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return formatDateISO(d);
}

/**
 * Ensures the default test account exists on any fresh Docker / DB startup.
 * Idempotent: does nothing if demo@investflow.ro already exists.
 */
export function seedTestAccount() {
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(TEST_ACCOUNT.email);

  if (existing) {
    return { created: false, userId: existing.id };
  }

  const passwordHash = bcrypt.hashSync(TEST_ACCOUNT.password, 10);

  const run = db.transaction(() => {
    const userRes = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run(TEST_ACCOUNT.name, TEST_ACCOUNT.email, passwordHash);

    const userId = userRes.lastInsertRowid;

    // 1) Standard Global Portfolio (USD) with realistic BUY & SELL markers
    const pGlobal = db
      .prepare(
        'INSERT INTO portfolios (user_id, name, currency, description, is_demo, initial_cash) VALUES (?, ?, ?, ?, 0, 0)'
      )
      .run(
        userId,
        'Portofoliu Global (USD)',
        'USD',
        'Portofoliu de test cu acțiuni SUA, ETF și Crypto'
      ).lastInsertRowid;

    const globalTrades = [
      ['AAPL', 'Apple Inc.', 'BUY', 12, 212.0, daysAgo(210), 'Intrare inițială Apple'],
      ['MSFT', 'Microsoft Corporation', 'BUY', 6, 408.0, daysAgo(190), 'Poziție long-term Microsoft'],
      ['NVDA', 'NVIDIA Corporation', 'BUY', 25, 118.5, daysAgo(165), 'Expunere AI & semiconductori'],
      ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 8, 550.0, daysAgo(140), 'Core ETF S&P 500'],
      ['NVDA', 'NVIDIA Corporation', 'SELL', 8, 142.0, daysAgo(95), 'Marcare parțială profit'],
      ['BTC-USD', 'Bitcoin USD', 'BUY', 0.04, 78000.0, daysAgo(75), 'Diversificare crypto'],
      ['AAPL', 'Apple Inc.', 'SELL', 4, 245.0, daysAgo(40), 'Rebalansare poziție'],
      ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 4, 595.0, daysAgo(12), 'Contribuție lunară ETF'],
    ];

    // 2) Romanian BVB Demo Account (RON) with 50,000 RON virtual budget & cash remaining
    const pBvb = db
      .prepare(
        'INSERT INTO portfolios (user_id, name, currency, description, is_demo, initial_cash) VALUES (?, ?, ?, ?, 1, 50000)'
      )
      .run(
        userId,
        'Cont Demo BVB (RON)',
        'RON',
        'Cont simulare cu buget virtual de 50.000 RON pe Bursa de Valori București'
      ).lastInsertRowid;

    const bvbTrades = [
      ['TLV.RO', 'Banca Transilvania S.A.', 'BUY', 200, 29.5, daysAgo(160), 'Intrare BVB - TLV'],
      ['H2O.RO', 'Hidroelectrica S.A.', 'BUY', 40, 134.0, daysAgo(120), 'Dividende & energie verde'],
      ['SNP.RO', 'OMV Petrom S.A.', 'BUY', 3000, 0.82, daysAgo(85), 'Poziție energie BVB'],
      ['TLV.RO', 'Banca Transilvania S.A.', 'SELL', 60, 34.5, daysAgo(30), 'Marcare parțială profit TLV'],
    ];

    const insertTx = db.prepare(
      `INSERT INTO transactions (portfolio_id, symbol, asset_name, type, quantity, price, fee, trade_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const [sym, name, type, qty, price, dt, notes] of globalTrades) {
      insertTx.run(pGlobal, sym, name, type, qty, price, calculateAutoFee(qty, price), dt, notes);
    }

    for (const [sym, name, type, qty, price, dt, notes] of bvbTrades) {
      insertTx.run(pBvb, sym, name, type, qty, price, calculateAutoFee(qty, price), dt, notes);
    }

    return userId;
  });

  const userId = run();
  console.log(`Seeded default test account: ${TEST_ACCOUNT.email}`);
  return { created: true, userId };
}
