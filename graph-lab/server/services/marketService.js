import { ASSETS } from '../db/seedData.js';

const CACHE_TTL_MS = 30 * 60 * 1000;
const priceCache = new Map();

// Deterministic PRNG so fallback synthetic returns are reproducible across runs
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFactorSeries(days = 252) {
  const rng = mulberry32(20261213);
  const gauss = () => {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const keys = ['tech', 'semi', 'macro', 'gold', 'ro', 'crypto'];
  const series = {};
  for (const k of keys) {
    series[k] = Array.from({ length: days }, () => gauss() * 0.014);
  }
  return series;
}

const SHARED_FACTORS = buildFactorSeries(252);

function generateSyntheticHistory(symbol, assetMeta) {
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = (hash * 31 + symbol.charCodeAt(i)) | 0;
  }
  const rng = mulberry32(Math.abs(hash) + 42);
  const gauss = () => {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const f = assetMeta?.factors || { tech: 0.4, semi: 0.2, macro: 0.5, gold: 0, ro: 0.1, crypto: 0.1 };
  const beta = assetMeta?.beta || 1.0;
  const days = 252;
  const closes = [];
  const dates = [];
  let price = 80 + (Math.abs(hash) % 240);
  const now = new Date();

  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - (days - i));
    dates.push(d.toISOString().slice(0, 10));

    const sysRet =
      (f.tech || 0) * SHARED_FACTORS.tech[i] +
      (f.semi || 0) * SHARED_FACTORS.semi[i] +
      (f.macro || 0) * SHARED_FACTORS.macro[i] +
      (f.gold || 0) * SHARED_FACTORS.gold[i] +
      (f.ro || 0) * SHARED_FACTORS.ro[i] +
      (f.crypto || 0) * SHARED_FACTORS.crypto[i];

    const idio = gauss() * 0.008 * Math.max(0.4, beta * 0.6);
    const drift = 0.0004 * (beta > 1.2 ? 1.4 : 0.9);
    const dailyRet = Math.max(-0.12, Math.min(0.12, drift + sysRet * 0.65 + idio));
    price = Math.max(1, price * (1 + dailyRet));
    closes.push(Number(price.toFixed(2)));
  }

  return { symbol, dates, closes, source: 'factor-model-fallback' };
}

export async function fetchAssetHistory(symbol) {
  const cached = priceCache.get(symbol);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  const assetMeta = ASSETS.find((a) => a.symbol === symbol);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?range=1y&interval=1d`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (InvestFlowGraphLab/1.0)',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp || [];
    const quoteCloses = result?.indicators?.quote?.[0]?.close || [];

    const dates = [];
    const closes = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = quoteCloses[i];
      if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
        dates.push(new Date(timestamps[i] * 1000).toISOString().slice(0, 10));
        closes.push(Number(c.toFixed(4)));
      }
    }

    if (closes.length < 30) {
      throw new Error('Insufficient history points');
    }

    const data = {
      symbol,
      name: result?.meta?.shortName || result?.meta?.longName || assetMeta?.name || symbol,
      currency: result?.meta?.currency || assetMeta?.currency || 'USD',
      dates,
      closes,
      source: 'yahoo-finance-live',
    };
    priceCache.set(symbol, { data, fetchedAt: Date.now() });
    return data;
  } catch {
    const fallback = generateSyntheticHistory(symbol, assetMeta);
    priceCache.set(symbol, { data: fallback, fetchedAt: Date.now() });
    return fallback;
  }
}

export function computeDailyReturns(closes) {
  const returns = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) {
      returns.push(Math.log(closes[i] / closes[i - 1]));
    }
  }
  return returns;
}

export function computeRSI14(closes) {
  if (closes.length < 16) return 50;
  let gains = 0;
  let losses = 0;
  const start = closes.length - 15;
  for (let i = start + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / 14;
  const avgLoss = losses / 14;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

export function computeAssetStats(history, spyReturns = null) {
  const returns = computeDailyReturns(history.closes);
  if (returns.length < 5) {
    return {
      lastPrice: history.closes[history.closes.length - 1] || 100,
      volatility: 0.25,
      annualReturn: 0.1,
      rsi: 50,
      beta: 1.0,
    };
  }

  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / Math.max(1, returns.length - 1);
  const volatility = Math.sqrt(variance * 252);
  const annualReturn = mean * 252;
  const rsi = computeRSI14(history.closes);
  const lastPrice = history.closes[history.closes.length - 1];

  let beta = null;
  if (spyReturns && spyReturns.length >= 20) {
    const len = Math.min(returns.length, spyReturns.length);
    const rA = returns.slice(-len);
    const rM = spyReturns.slice(-len);
    const meanA = rA.reduce((a, b) => a + b, 0) / len;
    const meanM = rM.reduce((a, b) => a + b, 0) / len;
    let cov = 0;
    let varM = 0;
    for (let i = 0; i < len; i++) {
      cov += (rA[i] - meanA) * (rM[i] - meanM);
      varM += (rM[i] - meanM) ** 2;
    }
    if (varM > 1e-12) {
      beta = Number((cov / varM).toFixed(2));
    }
  }

  return {
    lastPrice: Number(lastPrice.toFixed(2)),
    volatility: Number(volatility.toFixed(4)),
    annualReturn: Number(annualReturn.toFixed(4)),
    rsi,
    beta,
  };
}

export function pearsonCorrelation(seriesA, seriesB) {
  const len = Math.min(seriesA.length, seriesB.length);
  if (len < 10) return 0;
  const a = seriesA.slice(-len);
  const b = seriesB.slice(-len);

  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < len; i++) {
    sumA += a[i];
    sumB += b[i];
  }
  const meanA = sumA / len;
  const meanB = sumB / len;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < len; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-12) return 0;
  return Number(Math.max(-1, Math.min(1, num / denom)).toFixed(4));
}
