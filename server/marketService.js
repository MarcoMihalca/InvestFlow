import db from './db.js';

export const POPULAR_SYMBOLS = [
  // Bursa Americană — NASDAQ & NYSE (USD)
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'NASDAQ (USD)', fallbackPrice: 345.0 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', category: 'NASDAQ (USD)', fallbackPrice: 432.0 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', category: 'NASDAQ (USD)', fallbackPrice: 138.8 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'NASDAQ (USD)', fallbackPrice: 254.5 },
  { symbol: 'META', name: 'Meta Platforms Inc.', category: 'NASDAQ (USD)', fallbackPrice: 625.7 },
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'NASDAQ (USD)', fallbackPrice: 410.6 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'NASDAQ (USD)', fallbackPrice: 185.0 },
  { symbol: 'NFLX', name: 'Netflix Inc.', category: 'NASDAQ (USD)', fallbackPrice: 58.0 },
  { symbol: 'NET', name: 'Cloudflare Inc.', category: 'NYSE (USD)', fallbackPrice: 384.0 },
  { symbol: 'MU', name: 'Micron Technology Inc.', category: 'NASDAQ (USD)', fallbackPrice: 727.0 },
  { symbol: 'QCOM', name: 'Qualcomm Inc.', category: 'NASDAQ (USD)', fallbackPrice: 162.0 },
  { symbol: 'INTC', name: 'Intel Corporation', category: 'NASDAQ (USD)', fallbackPrice: 58.5 },
  { symbol: 'AMD', name: 'Advanced Micro Devices Inc.', category: 'NASDAQ (USD)', fallbackPrice: 451.1 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', category: 'NASDAQ (USD)', fallbackPrice: 220.0 },
  { symbol: 'PLTR', name: 'Palantir Technologies Inc.', category: 'NASDAQ (USD)', fallbackPrice: 75.0 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', category: 'NYSE (USD)', fallbackPrice: 245.0 },
  { symbol: 'V', name: 'Visa Inc.', category: 'NYSE (USD)', fallbackPrice: 315.0 },
  { symbol: 'KO', name: 'The Coca-Cola Company', category: 'NYSE (USD)', fallbackPrice: 64.0 },
  { symbol: 'BRK-B', name: 'Berkshire Hathaway Inc. (Class B)', category: 'NYSE (USD)', fallbackPrice: 465.0 },
  { symbol: 'DXYZ', name: 'SpaceX (via Destiny Tech100 Fund)', category: 'NYSE (USD)', fallbackPrice: 25.6 },
  // Mărfuri & ETF-uri SUA / Europa
  { symbol: 'GLD', name: 'SPDR Gold Shares (Aur)', category: 'ETF Aur (USD)', fallbackPrice: 346.9 },
  { symbol: 'GC=F', name: 'Gold Futures (Aur Spot)', category: 'Mărfuri (USD)', fallbackPrice: 3783.0 },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', category: 'ETF SUA (USD)', fallbackPrice: 598.3 },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust (Nasdaq-100)', category: 'ETF SUA (USD)', fallbackPrice: 511.7 },
  { symbol: 'VWCE.DE', name: 'Vanguard FTSE All-World UCITS ETF', category: 'ETF Europa (EUR)', fallbackPrice: 132.4 },
  // BVB România (live via Yahoo Finance cu sufix .RO)
  { symbol: 'TLV.RO', name: 'Banca Transilvania S.A.', category: 'BVB România (RON)', fallbackPrice: 36.4 },
  { symbol: 'H2O.RO', name: 'Hidroelectrica S.A.', category: 'BVB România (RON)', fallbackPrice: 184.0 },
  { symbol: 'SNP.RO', name: 'OMV Petrom S.A.', category: 'BVB România (RON)', fallbackPrice: 1.28 },
  { symbol: 'SNG.RO', name: 'Romgaz S.A.', category: 'BVB România (RON)', fallbackPrice: 18.0 },
  { symbol: 'BRD.RO', name: 'BRD - Groupe Société Générale', category: 'BVB România (RON)', fallbackPrice: 31.1 },
  { symbol: 'EL.RO', name: 'Electrica S.A.', category: 'BVB România (RON)', fallbackPrice: 14.5 },
  { symbol: 'FP.RO', name: 'Fondul Proprietatea S.A.', category: 'BVB România (RON)', fallbackPrice: 0.42 },
  { symbol: 'DIGI.RO', name: 'Digi Communications N.V.', category: 'BVB România (RON)', fallbackPrice: 66.0 },
  { symbol: 'TGN.RO', name: 'Transgaz S.A.', category: 'BVB România (RON)', fallbackPrice: 24.5 },
  // Crypto
  { symbol: 'BTC-USD', name: 'Bitcoin USD', category: 'Crypto (USD)', fallbackPrice: 94200.0 },
  { symbol: 'ETH-USD', name: 'Ethereum USD', category: 'Crypto (USD)', fallbackPrice: 3420.0 },
];

export function formatDateISO(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateISO(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function todayISO() {
  return formatDateISO(new Date());
}

export function enumerateDates(startISO, endISO) {
  const dates = [];
  const cur = parseDateISO(startISO);
  const end = parseDateISO(endISO);
  while (cur <= end) {
    dates.push(formatDateISO(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function normalizeSymbol(symbol) {
  return String(symbol || '').trim().toUpperCase();
}

export function lookupAssetName(symbol) {
  const norm = normalizeSymbol(symbol);
  const found = POPULAR_SYMBOLS.find((item) => item.symbol === norm);
  return found ? found.name : norm;
}

export async function fetchYahooHistory(symbol, range = '5y') {
  const norm = normalizeSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(norm)}?range=${encodeURIComponent(range)}&interval=1d`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Licenta1Portfolio/1.0)',
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      return { ok: false, count: 0, error: `HTTP ${response.status}` };
    }

    const data = await response.json();
    const result = data?.chart?.result?.[0];
    const meta = result?.meta || {};
    const timestamps = result?.timestamp || [];
    const closes = result?.indicators?.quote?.[0]?.close || [];

    if (!timestamps.length || !closes.length) {
      return { ok: false, count: 0, error: 'Nu există date istorice disponibile.' };
    }

    const upsert = db.prepare(`
      INSERT INTO price_history (symbol, price_date, close_price, source, updated_at)
      VALUES (?, ?, ?, 'live', datetime('now'))
      ON CONFLICT(symbol, price_date) DO UPDATE SET
        close_price = excluded.close_price,
        source = 'live',
        updated_at = datetime('now')
    `);

    const insertMany = db.transaction((rows) => {
      for (const [d, p] of rows) {
        upsert.run(norm, d, p);
      }
    });

    const rows = [];
    for (let i = 0; i < timestamps.length; i++) {
      const close = closes[i];
      if (typeof close === 'number' && Number.isFinite(close) && close > 0) {
        const dt = formatDateISO(new Date(timestamps[i] * 1000));
        rows.push([dt, Number(close.toFixed(4))]);
      }
    }

    const livePrice =
      typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0
        ? Number(meta.regularMarketPrice.toFixed(4))
        : rows.length
          ? rows[rows.length - 1][1]
          : null;

    if (livePrice) {
      const today = todayISO();
      if (!rows.length || rows[rows.length - 1][0] < today) {
        rows.push([today, livePrice]);
      }
    }

    insertMany(rows);
    return {
      ok: true,
      count: rows.length,
      latestPrice: livePrice,
      currency: meta.currency || null,
      exchange: meta.exchangeName || null,
      shortName: meta.shortName || meta.longName || lookupAssetName(norm),
    };
  } catch (err) {
    return { ok: false, count: 0, error: err?.message || 'Fetch failed' };
  } finally {
    clearTimeout(timer);
  }
}

export async function ensureFreshSymbolHistory(symbol) {
  const norm = normalizeSymbol(symbol);
  const existing = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MAX(updated_at) AS last_updated
       FROM price_history
       WHERE symbol = ? AND source = 'live'`
    )
    .get(norm);

  if (existing && existing.cnt >= 200 && existing.last_updated) {
    const ageMs = Date.now() - new Date(existing.last_updated + 'Z').getTime();
    if (ageMs < 6 * 60 * 60 * 1000) {
      return { ok: true, cached: true };
    }
  }
  return fetchYahooHistory(norm, '5y');
}

export function getEarliestStoredPriceDate(symbol) {
  const norm = normalizeSymbol(symbol);
  const row = db
    .prepare('SELECT MIN(price_date) AS min_date FROM price_history WHERE symbol = ?')
    .get(norm);
  return row?.min_date || null;
}

export function setManualPrice(symbol, priceDate, closePrice) {
  const norm = normalizeSymbol(symbol);
  const dt = priceDate || todayISO();
  const price = Number(closePrice);
  if (!norm || !Number.isFinite(price) || price <= 0) {
    throw new Error('Simbol sau preț invalid.');
  }
  db.prepare(`
    INSERT INTO price_history (symbol, price_date, close_price, source, updated_at)
    VALUES (?, ?, ?, 'manual', datetime('now'))
    ON CONFLICT(symbol, price_date) DO UPDATE SET
      close_price = excluded.close_price,
      source = 'manual',
      updated_at = datetime('now')
  `).run(norm, dt, Number(price.toFixed(4)));

  return { symbol: norm, price_date: dt, close_price: Number(price.toFixed(4)) };
}

/**
 * Builds a complete daily price map { 'YYYY-MM-DD': number } for `symbol`
 * across [startISO, endISO].
 */
export function buildPriceMapForSymbol(symbol, startISO, endISO, symbolTransactions = []) {
  const norm = normalizeSymbol(symbol);
  const dates = enumerateDates(startISO, endISO);
  const priceMap = new Map();

  const stored = db
    .prepare(
      `SELECT price_date, close_price, source
       FROM price_history
       WHERE symbol = ?
       ORDER BY price_date ASC`
    )
    .all(norm);

  const liveOrManualByDate = new Map();
  let lastStoredBeforeStart = null;

  for (const row of stored) {
    liveOrManualByDate.set(row.price_date, row.close_price);
    if (row.price_date <= startISO) {
      lastStoredBeforeStart = row.close_price;
    }
  }

  const hasRichHistory = stored.length >= 10;

  if (hasRichHistory) {
    let lastKnown = lastStoredBeforeStart ?? stored[0].close_price;
    for (const d of dates) {
      if (liveOrManualByDate.has(d)) {
        lastKnown = liveOrManualByDate.get(d);
      }
      priceMap.set(d, Number(lastKnown.toFixed(4)));
    }
    return { priceMap, source: stored.some((r) => r.source === 'live') ? 'live' : 'manual' };
  }

  const anchors = new Map();
  for (const tx of symbolTransactions) {
    if (tx.price > 0) {
      anchors.set(tx.trade_date, tx.price);
    }
  }
  for (const row of stored) {
    anchors.set(row.price_date, row.close_price);
  }

  const knownMeta = POPULAR_SYMBOLS.find((p) => p.symbol === norm);
  const sortedAnchors = [...anchors.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  if (sortedAnchors.length === 0) {
    const base = knownMeta?.fallbackPrice || 100;
    for (const d of dates) {
      priceMap.set(d, base);
    }
    return { priceMap, source: 'estimated' };
  }

  const lastAnchorDate = sortedAnchors[sortedAnchors.length - 1][0];
  const lastAnchorPrice = sortedAnchors[sortedAnchors.length - 1][1];
  const hasManualAtEnd = stored.some((r) => r.price_date >= lastAnchorDate && r.source === 'manual');

  if (lastAnchorDate < endISO && !hasManualAtEnd) {
    const rand = seededRandom(hashSeed(`${norm}:end:${lastAnchorDate}`));
    const daysAhead = Math.max(
      1,
      Math.round((parseDateISO(endISO) - parseDateISO(lastAnchorDate)) / 86400000)
    );
    const driftFactor = 1 + (rand() * 0.16 - 0.04) * Math.min(1, daysAhead / 90);
    const endPrice = Math.max(0.01, Number((lastAnchorPrice * driftFactor).toFixed(4)));
    sortedAnchors.push([endISO, endPrice]);
  }

  const rand = seededRandom(hashSeed(`${norm}:${startISO}`));
  const anchorIdx = [];
  for (const [ad, ap] of sortedAnchors) {
    const idx = dates.indexOf(ad);
    if (idx !== -1) {
      anchorIdx.push({ idx, price: ap });
    }
  }

  const firstPrice = sortedAnchors[0][1];
  const finalPrice = sortedAnchors[sortedAnchors.length - 1][1];

  if (!anchorIdx.length || anchorIdx[0].idx > 0) {
    anchorIdx.unshift({ idx: 0, price: firstPrice });
  }
  if (anchorIdx[anchorIdx.length - 1].idx < dates.length - 1) {
    anchorIdx.push({ idx: dates.length - 1, price: finalPrice });
  }

  for (let s = 0; s < anchorIdx.length - 1; s++) {
    const a = anchorIdx[s];
    const b = anchorIdx[s + 1];
    const span = b.idx - a.idx;
    if (span <= 0) {
      priceMap.set(dates[a.idx], Number(a.price.toFixed(4)));
      continue;
    }

    const walk = [0];
    for (let k = 1; k <= span; k++) {
      const step = (rand() - 0.5) * 0.024;
      walk.push(walk[k - 1] + step);
    }
    const endWalk = walk[span];

    for (let k = 0; k <= span; k++) {
      const t = k / span;
      const linear = a.price + (b.price - a.price) * t;
      const bridgeNoise = walk[k] - t * endWalk;
      const clampedMult = Math.max(0.75, Math.min(1.25, 1 + bridgeNoise));
      const val = k === 0 ? a.price : k === span ? b.price : linear * clampedMult;
      priceMap.set(dates[a.idx + k], Number(Math.max(0.0001, val).toFixed(4)));
    }
  }

  if (dates.length === 1) {
    priceMap.set(dates[0], Number(firstPrice.toFixed(4)));
  }

  return { priceMap, source: stored.length > 0 ? 'manual' : 'estimated' };
}
