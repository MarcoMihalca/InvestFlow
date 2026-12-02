export type IndicatorId =
  | 'sma20'
  | 'sma50'
  | 'ema12'
  | 'ema26'
  | 'bb20'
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
