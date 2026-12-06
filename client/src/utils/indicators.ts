export type IndicatorId =
  | 'sma20'
  | 'sma50'
  | 'ema12'
  | 'ema26'
  | 'bb20'
  | 'kalman'
  | 'wavelet'
  | 'rsi14'
  | 'macd'
  | 'markers'
  | 'highlow'
  | 'costline';

export interface IndicatorDefinition {
  id: IndicatorId;
  shortName: string;
  name: string;
  category: 'overlay' | 'oscillator' | 'marker';
  color: string;
  description: string;
  descriptionEn: string;
}

export const INDICATOR_CATALOG: IndicatorDefinition[] = [
  {
    id: 'sma20',
    shortName: 'SMA 20',
    name: 'Simple Moving Average (20)',
    category: 'overlay',
    color: '#f59e0b',
    description: 'Media mobilă simplă pe 20 de zile — identifică trendul pe termen scurt.',
    descriptionEn: '20-day simple moving average — tracks short-term trend direction.',
  },
  {
    id: 'sma50',
    shortName: 'SMA 50',
    name: 'Simple Moving Average (50)',
    category: 'overlay',
    color: '#a855f7',
    description: 'Media mobilă simplă pe 50 de zile — identifică trendul pe termen mediu.',
    descriptionEn: '50-day simple moving average — tracks medium-term trend direction.',
  },
  {
    id: 'ema12',
    shortName: 'EMA 12',
    name: 'Exponential Moving Average (12)',
    category: 'overlay',
    color: '#06b6d4',
    description: 'Medie mobilă exponențială rapidă (12 zile), sensibilă la mișcările recente.',
    descriptionEn: 'Fast 12-day exponential moving average reacting quickly to recent moves.',
  },
  {
    id: 'ema26',
    shortName: 'EMA 26',
    name: 'Exponential Moving Average (26)',
    category: 'overlay',
    color: '#ec4899',
    description: 'Medie mobilă exponențială lentă (26 zile), utilă pentru crossover-uri cu EMA 12.',
    descriptionEn: 'Slow 26-day exponential moving average, ideal for crossovers with EMA 12.',
  },
  {
    id: 'bb20',
    shortName: 'Bollinger (20, 2)',
    name: 'Bollinger Bands (20, 2σ)',
    category: 'overlay',
    color: '#6366f1',
    description: 'Benzi de volatilitate (±2 deviații standard față de SMA 20).',
    descriptionEn: 'Volatility bands (±2 standard deviations around SMA 20).',
  },
  {
    id: 'kalman',
    shortName: 'Kalman Filter',
    name: 'Adaptive 1D Kalman Filter',
    category: 'overlay',
    color: '#22c55e',
    description: 'Filtru recursiv în timp real — urmărește trendul curat cu lag mult mai mic decât SMA.',
    descriptionEn: 'Recursive real-time filter — tracks clean trend with far less lag than SMA.',
  },
  {
    id: 'wavelet',
    shortName: 'Wavelet (DWT)',
    name: 'Haar Wavelet Denoising',
    category: 'overlay',
    color: '#f97316',
    description: 'Transformata Wavelet multi-nivel — elimină zgomotul zilnic păstrând schimbările bruște.',
    descriptionEn: 'Multi-level Wavelet Transform — strips daily noise while preserving sharp shifts.',
  },
  {
    id: 'rsi14',
    shortName: 'RSI (14)',
    name: 'Relative Strength Index (14)',
    category: 'oscillator',
    color: '#c084fc',
    description: 'Oscilator de momentum (0–100): >70 supracumpărat, <30 supravândut.',
    descriptionEn: 'Momentum oscillator (0–100): >70 overbought, <30 oversold.',
  },
  {
    id: 'macd',
    shortName: 'MACD (12, 26, 9)',
    name: 'MACD + Signal + Histogram',
    category: 'oscillator',
    color: '#38bdf8',
    description: 'Convergența/divergența mediilor mobile (EMA 12 − EMA 26) cu linie de semnal 9.',
    descriptionEn: 'Moving Average Convergence Divergence (EMA 12 − EMA 26) with 9-day signal.',
  },
  {
    id: 'markers',
    shortName: 'Buy / Sell (▲/▼)',
    name: 'Trade Markers',
    category: 'marker',
    color: '#10b981',
    description: 'Afișează triunghiuri verzi (▲) la cumpărări și roșii (▼) la vânzări pe grafic.',
    descriptionEn: 'Displays green triangles (▲) for buys and red triangles (▼) for sells.',
  },
  {
    id: 'highlow',
    shortName: 'High / Low',
    name: 'Period High & Low Markers',
    category: 'marker',
    color: '#facc15',
    description: 'Evidențiază automat cel mai mare și cel mai mic punct din intervalul afișat.',
    descriptionEn: 'Automatically highlights the highest and lowest points in the visible range.',
  },
  {
    id: 'costline',
    shortName: 'Avg Cost / Invested',
    name: 'Cost Basis Reference Line',
    category: 'marker',
    color: '#94a3b8',
    description: 'Afișează linia punctată de referință pentru costul mediu / capitalul investit.',
    descriptionEn: 'Displays the dashed reference line for average buy price / invested capital.',
  },
];

export const DEFAULT_ACTIVE_INDICATORS: IndicatorId[] = ['markers', 'costline'];

export function computeSMA(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period || period <= 0) return result;

  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      result[i] = Number((sum / period).toFixed(4));
    }
  }
  return result;
}

export function computeEMA(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period || period <= 0) return result;

  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let ema = sum / period;
  result[period - 1] = Number(ema.toFixed(4));

  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    result[i] = Number(ema.toFixed(4));
  }
  return result;
}

export function computeBollingerBands(
  values: number[],
  period = 20,
  mult = 2
): {
  upper: Array<number | null>;
  middle: Array<number | null>;
  lower: Array<number | null>;
} {
  const upper: Array<number | null> = new Array(values.length).fill(null);
  const middle = computeSMA(values, period);
  const lower: Array<number | null> = new Array(values.length).fill(null);

  if (values.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < values.length; i++) {
    const mean = middle[i];
    if (mean === null) continue;
    let sqDiff = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = values[j] - mean;
      sqDiff += diff * diff;
    }
    const std = Math.sqrt(sqDiff / period);
    upper[i] = Number((mean + mult * std).toFixed(4));
    lower[i] = Number(Math.max(0, mean - mult * std).toFixed(4));
  }

  return { upper, middle, lower };
}

/**
 * Wilder's RSI (14)
 */
export function computeRSI(values: number[], period = 14): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const delta = values[i] - values[i - 1];
    if (delta >= 0) gainSum += delta;
    else lossSum -= delta;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  result[period] =
    avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

  for (let i = period + 1; i < values.length; i++) {
    const delta = values[i] - values[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = Number((100 - 100 / (1 + rs)).toFixed(2));
    }
  }

  return result;
}

/**
 * MACD (12, 26, 9)
 */
export function computeMACD(
  values: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): {
  macd: Array<number | null>;
  signal: Array<number | null>;
  histogram: Array<number | null>;
} {
  const emaFast = computeEMA(values, fast);
  const emaSlow = computeEMA(values, slow);
  const macd: Array<number | null> = new Array(values.length).fill(null);

  const validMacdValues: number[] = [];
  const validIndices: number[] = [];

  for (let i = 0; i < values.length; i++) {
    if (emaFast[i] !== null && emaSlow[i] !== null) {
      const m = Number(((emaFast[i] as number) - (emaSlow[i] as number)).toFixed(4));
      macd[i] = m;
      validMacdValues.push(m);
      validIndices.push(i);
    }
  }

  const signalRaw = computeEMA(validMacdValues, signalPeriod);
  const signal: Array<number | null> = new Array(values.length).fill(null);
  const histogram: Array<number | null> = new Array(values.length).fill(null);

  for (let j = 0; j < validIndices.length; j++) {
    const idx = validIndices[j];
    const sig = signalRaw[j];
    if (sig !== null && macd[idx] !== null) {
      signal[idx] = sig;
      histogram[idx] = Number(((macd[idx] as number) - sig).toFixed(4));
    }
  }

  return { macd, signal, histogram };
}

export function findHighLowIndices(values: number[]): {
  highIdx: number;
  lowIdx: number;
} | null {
  if (values.length < 2) return null;
  let highIdx = 0;
  let lowIdx = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[highIdx]) highIdx = i;
    if (values[i] < values[lowIdx]) lowIdx = i;
  }
  return { highIdx, lowIdx };
}

/**
 * Adaptive 1D Kalman Filter (causal / online):
 * Scale-invariant measurement noise R estimated from price differences.
 */
export function computeKalmanFilter(values: number[], processRatio = 0.08): Array<number | null> {
  if (values.length === 0) return [];
  if (values.length === 1) return [Number(values[0].toFixed(4))];

  // Estimate measurement variance R from daily differences so it scales across RON/USD/BTC
  let sumSqDiff = 0;
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    sumSqDiff += d * d;
  }
  const avgSqDiff = sumSqDiff / Math.max(1, values.length - 1);
  const R = Math.max(avgSqDiff, 1e-8);
  const Q = R * processRatio;

  let x = values[0];
  let P = R;
  const out: Array<number | null> = [Number(x.toFixed(4))];

  for (let i = 1; i < values.length; i++) {
    const z = values[i];
    // Predict
    const P_pred = P + Q;
    // Update
    const K = P_pred / (P_pred + R);
    x = x + K * (z - x);
    P = (1 - K) * P_pred;
    out.push(Number(x.toFixed(4)));
  }

  return out;
}

/**
 * Multi-level Haar Discrete Wavelet Transform (DWT) with Universal Soft Thresholding (VisuShrink).
 * Pads symmetrically to next power of 2, denoises detail levels, and reconstructs cleanly.
 */
export function computeWaveletDenoising(values: number[], maxLevels = 3): Array<number | null> {
  const n = values.length;
  if (n === 0) return [];
  if (n < 4) return values.map((v) => Number(v.toFixed(4)));

  // Pad symmetrically to next power of 2
  let m = 1;
  while (m < n) m <<= 1;

  const padded = new Array<number>(m);
  for (let i = 0; i < n; i++) padded[i] = values[i];
  for (let i = n; i < m; i++) {
    const mirror = Math.max(0, Math.min(n - 1, 2 * n - 1 - i));
    padded[i] = values[mirror];
  }

  const levels = Math.min(maxLevels, Math.floor(Math.log2(m)));
  const invSqrt2 = Math.SQRT1_2;
  const details: number[][] = [];
  let approx = padded;

  // Forward Haar DWT
  for (let lvl = 0; lvl < levels; lvl++) {
    const half = approx.length >> 1;
    const nextApprox = new Array<number>(half);
    const detail = new Array<number>(half);
    for (let i = 0; i < half; i++) {
      const a = approx[2 * i];
      const b = approx[2 * i + 1];
      nextApprox[i] = (a + b) * invSqrt2;
      detail[i] = (a - b) * invSqrt2;
    }
    details.push(detail);
    approx = nextApprox;
  }

  // Robust noise estimation (MAD) from finest detail level D1
  const absD1 = details[0].map((v) => Math.abs(v)).sort((a, b) => a - b);
  const medianAbs = absD1[Math.floor(absD1.length / 2)] || 0;
  const sigma = medianAbs / 0.6745;
  const lambda = sigma * Math.sqrt(2 * Math.log(n));

  // Soft thresholding on detail coefficients
  const denoisedDetails = details.map((detail) =>
    detail.map((c) => {
      const absC = Math.abs(c);
      if (absC <= lambda) return 0;
      return Math.sign(c) * (absC - lambda);
    })
  );

  // Inverse Haar DWT
  let recon = approx;
  for (let lvl = levels - 1; lvl >= 0; lvl--) {
    const detail = denoisedDetails[lvl];
    const nextRecon = new Array<number>(recon.length * 2);
    for (let i = 0; i < recon.length; i++) {
      const a = recon[i];
      const d = detail[i];
      nextRecon[2 * i] = (a + d) * invSqrt2;
      nextRecon[2 * i + 1] = (a - d) * invSqrt2;
    }
    recon = nextRecon;
  }

  return recon.slice(0, n).map((v) => Number(Math.max(0, v).toFixed(4)));
}
