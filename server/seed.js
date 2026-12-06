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

function qtyForUsd(usdAmount, unitPrice) {
  return Number((usdAmount / unitPrice).toFixed(6));
}

function ensurePortfolioWithTrades(userId, config, trades) {
  const existing = db
    .prepare('SELECT id FROM portfolios WHERE user_id = ? AND name = ?')
    .get(userId, config.name);

  if (existing) {
    return { created: false, id: existing.id };
  }

  const portfolioId = db
    .prepare(
      'INSERT INTO portfolios (user_id, name, currency, description, is_demo, initial_cash) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      userId,
      config.name,
      config.currency,
      config.description,
      config.isDemo ? 1 : 0,
      config.initialCash || 0
    ).lastInsertRowid;

  const insertTx = db.prepare(
    `INSERT INTO transactions (portfolio_id, symbol, asset_name, type, quantity, price, fee, trade_date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const [sym, assetName, type, qty, price, dt, notes] of trades) {
    insertTx.run(portfolioId, sym, assetName, type, qty, price, calculateAutoFee(qty, price), dt, notes);
  }

  return { created: true, id: portfolioId };
}

/**
 * Ensures the default test account and its preset portfolios (including 100$, 500$, 1000$ US profiles)
 * exist on every startup. Fully idempotent per user and per portfolio name.
 */
export function seedTestAccount() {
  const run = db.transaction(() => {
    let user = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(TEST_ACCOUNT.email);

    let userCreated = false;
    if (!user) {
      const passwordHash = bcrypt.hashSync(TEST_ACCOUNT.password, 10);
      const res = db
        .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        .run(TEST_ACCOUNT.name, TEST_ACCOUNT.email, passwordHash);
      user = { id: res.lastInsertRowid };
      userCreated = true;
    }

    const userId = user.id;

    // 1) Profil 100$ — Netflix ($20), Amazon ($50), Cloudflare ($30)
    ensurePortfolioWithTrades(
      userId,
      {
        name: '100$',
        currency: 'USD',
        description: 'Portofoliu 100$ — Netflix ($20), Amazon ($50), Cloudflare ($30)',
        isDemo: false,
        initialCash: 0,
      },
      [
        ['NFLX', 'Netflix Inc.', 'BUY', qtyForUsd(20, 82.18), 82.18, daysAgo(175), 'Alocare $20 în Netflix (NASDAQ)'],
        ['AMZN', 'Amazon.com Inc.', 'BUY', qtyForUsd(50, 246.03), 246.03, daysAgo(170), 'Alocare $50 în Amazon (NASDAQ)'],
        ['NET', 'Cloudflare Inc.', 'BUY', qtyForUsd(30, 250.11), 250.11, daysAgo(165), 'Alocare $30 în Cloudflare (NYSE)'],
      ]
    );

    // 2) Profil 500$ — Aur ($150), SpaceX via DXYZ ($150), Micron ($200)
    ensurePortfolioWithTrades(
      userId,
      {
        name: '500$',
        currency: 'USD',
        description: 'Portofoliu 500$ — Aur GLD ($150), SpaceX via DXYZ ($150), Micron MU ($200)',
        isDemo: false,
        initialCash: 0,
      },
      [
        ['GLD', 'SPDR Gold Shares (Aur)', 'BUY', qtyForUsd(150, 396.24), 396.24, daysAgo(175), 'Alocare $150 în Aur (ETF GLD)'],
        ['DXYZ', 'SpaceX (via Destiny Tech100 Fund)', 'BUY', qtyForUsd(150, 41.79), 41.79, daysAgo(168), 'Alocare $150 expunere SpaceX (NYSE: DXYZ)'],
        ['MU', 'Micron Technology Inc.', 'BUY', qtyForUsd(200, 864.01), 864.01, daysAgo(160), 'Alocare $200 în Micron (NASDAQ: MU)'],
      ]
    );

    // 3) Profil 1000$ — Meta, Tesla, Apple, Qualcomm, Intel, AMD, NVIDIA
    ensurePortfolioWithTrades(
      userId,
      {
        name: '1000$',
        currency: 'USD',
        description: 'Portofoliu 1000$ — Meta, Tesla, Apple, Qualcomm, Intel, AMD și NVIDIA',
        isDemo: false,
        initialCash: 0,
      },
      [
        ['META', 'Meta Platforms Inc.', 'BUY', qtyForUsd(150, 593.0), 593.0, daysAgo(175), 'Alocare $150 în Meta (NASDAQ)'],
        ['TSLA', 'Tesla Inc.', 'BUY', qtyForUsd(150, 391.0), 391.0, daysAgo(170), 'Alocare $150 în Tesla (NASDAQ)'],
        ['AAPL', 'Apple Inc.', 'BUY', qtyForUsd(150, 307.34), 307.34, daysAgo(165), 'Alocare $150 în Apple (NASDAQ)'],
        ['QCOM', 'Qualcomm Inc.', 'BUY', qtyForUsd(125, 215.94), 215.94, daysAgo(160), 'Alocare $125 în Qualcomm (NASDAQ)'],
        ['INTC', 'Intel Corporation', 'BUY', qtyForUsd(125, 99.17), 99.17, daysAgo(155), 'Alocare $125 în Intel (NASDAQ)'],
        ['AMD', 'Advanced Micro Devices Inc.', 'BUY', qtyForUsd(150, 466.38), 466.38, daysAgo(150), 'Alocare $150 în AMD (NASDAQ)'],
        ['NVDA', 'NVIDIA Corporation', 'BUY', qtyForUsd(150, 205.1), 205.1, daysAgo(145), 'Alocare $150 în NVIDIA (NASDAQ)'],
      ]
    );

    // 4) Standard Global Portfolio (USD) with BUY & SELL markers
    ensurePortfolioWithTrades(
      userId,
      {
        name: 'Portofoliu Global (USD)',
        currency: 'USD',
        description: 'Portofoliu de test cu acțiuni SUA, ETF și Crypto (cumpărări & vânzări)',
        isDemo: false,
        initialCash: 0,
      },
      [
        ['AAPL', 'Apple Inc.', 'BUY', 12, 212.0, daysAgo(210), 'Intrare inițială Apple'],
        ['MSFT', 'Microsoft Corporation', 'BUY', 6, 408.0, daysAgo(190), 'Poziție long-term Microsoft'],
        ['NVDA', 'NVIDIA Corporation', 'BUY', 25, 118.5, daysAgo(165), 'Expunere AI & semiconductori'],
        ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 8, 550.0, daysAgo(140), 'Core ETF S&P 500'],
        ['NVDA', 'NVIDIA Corporation', 'SELL', 8, 142.0, daysAgo(95), 'Marcare parțială profit'],
        ['BTC-USD', 'Bitcoin USD', 'BUY', 0.04, 78000.0, daysAgo(75), 'Diversificare crypto'],
        ['AAPL', 'Apple Inc.', 'SELL', 4, 245.0, daysAgo(40), 'Rebalansare poziție'],
        ['SPY', 'SPDR S&P 500 ETF Trust', 'BUY', 4, 595.0, daysAgo(12), 'Contribuție lunară ETF'],
      ]
    );

    // 5) Romanian BVB Demo Account (RON) with 50,000 RON virtual budget
    ensurePortfolioWithTrades(
      userId,
      {
        name: 'Cont Demo BVB (RON)',
        currency: 'RON',
        description: 'Cont simulare cu buget virtual de 50.000 RON pe Bursa de Valori București',
        isDemo: true,
        initialCash: 50000,
      },
      [
        ['TLV.RO', 'Banca Transilvania S.A.', 'BUY', 200, 29.5, daysAgo(160), 'Intrare BVB - TLV'],
        ['H2O.RO', 'Hidroelectrica S.A.', 'BUY', 40, 134.0, daysAgo(120), 'Dividende & energie verde'],
        ['SNP.RO', 'OMV Petrom S.A.', 'BUY', 3000, 0.82, daysAgo(85), 'Poziție energie BVB'],
        ['TLV.RO', 'Banca Transilvania S.A.', 'SELL', 60, 34.5, daysAgo(30), 'Marcare parțială profit TLV'],
      ]
    );

    return { created: userCreated, userId };
  });

  const outcome = run();
  console.log(`Test account ready: ${TEST_ACCOUNT.email}`);
  return outcome;
}
