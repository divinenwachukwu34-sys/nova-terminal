import type { Candle } from '../types';

export type Series = (number | null)[];

export function sma(values: number[], length: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (length <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= length) sum -= values[i - length];
    if (i >= length - 1) out[i] = sum / length;
  }
  return out;
}

export function ema(values: number[], length: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (length <= 0 || values.length < length) return out;
  const k = 2 / (length + 1);
  let prev = values.slice(0, length).reduce((a, b) => a + b, 0) / length;
  out[length - 1] = prev;
  for (let i = length; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function wma(values: number[], length: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (length <= 0) return out;
  const denominator = (length * (length + 1)) / 2;
  for (let i = length - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = 0; j < length; j++) sum += values[i - j] * (length - j);
    out[i] = sum / denominator;
  }
  return out;
}

export function stdev(values: number[], length: number): Series {
  const out: Series = new Array(values.length).fill(null);
  const means = sma(values, length);
  for (let i = length - 1; i < values.length; i++) {
    const mean = means[i];
    if (mean === null) continue;
    let variance = 0;
    for (let j = i - length + 1; j <= i; j++) variance += (values[j] - mean) ** 2;
    out[i] = Math.sqrt(variance / length);
  }
  return out;
}

export interface BollingerResult {
  upper: Series;
  middle: Series;
  lower: Series;
}

export function bollinger(values: number[], length: number, mult: number): BollingerResult {
  const middle = sma(values, length);
  const dev = stdev(values, length);
  return {
    middle,
    upper: middle.map((m, i) => (m === null || dev[i] === null ? null : m + (dev[i] as number) * mult)),
    lower: middle.map((m, i) => (m === null || dev[i] === null ? null : m - (dev[i] as number) * mult)),
  };
}

export function rsi(values: number[], length = 14): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < length + 1) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  let avgGain = gain / length;
  let avgLoss = loss / length;
  out[length] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = length + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    avgGain = (avgGain * (length - 1) + Math.max(diff, 0)) / length;
    avgLoss = (avgLoss * (length - 1) + Math.max(-diff, 0)) / length;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export interface MacdResult {
  macd: Series;
  signal: Series;
  histogram: Series;
}

export function macd(values: number[], fast = 12, slow = 26, signalLength = 9): MacdResult {
  const emaFast = ema(values, fast);
  const emaSlow = ema(values, slow);
  const macdLine: Series = values.map((_, i) =>
    emaFast[i] === null || emaSlow[i] === null ? null : (emaFast[i] as number) - (emaSlow[i] as number),
  );
  const defined = macdLine.map((v) => v ?? 0);
  const signalRaw = ema(defined, signalLength);
  const signal = signalRaw.map((v, i) => (macdLine[i] === null ? null : v));
  const histogram = macdLine.map((v, i) =>
    v === null || signal[i] === null ? null : v - (signal[i] as number),
  );
  return { macd: macdLine, signal, histogram };
}

export interface StochResult {
  k: Series;
  d: Series;
}

export function stochastic(candles: Candle[], kLength = 14, dLength = 3, smooth = 3): StochResult {
  const raw: Series = new Array(candles.length).fill(null);
  for (let i = kLength - 1; i < candles.length; i++) {
    let high = -Infinity;
    let low = Infinity;
    for (let j = i - kLength + 1; j <= i; j++) {
      high = Math.max(high, candles[j].high);
      low = Math.min(low, candles[j].low);
    }
    raw[i] = high === low ? 50 : ((candles[i].close - low) / (high - low)) * 100;
  }
  const smoothed = sma(raw.map((v) => v ?? 0), smooth);
  const k = smoothed.map((v, i) => (raw[i] === null ? null : v));
  const d = sma(k.map((v) => v ?? 0), dLength).map((v, i) =>
    raw[i] === null ? null : v,
  );
  return { k, d };
}

export function atr(candles: Candle[], length = 14): Series {
  const out: Series = new Array(candles.length).fill(null);
  if (candles.length < length + 1) return out;
  const trs: number[] = [0];
  for (let i = 1; i < candles.length; i++) {
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    );
    trs.push(tr);
  }
  const initial = trs.slice(1, length + 1).reduce((a, b) => a + b, 0) / length;
  out[length] = initial;
  let prev = initial;
  for (let i = length + 1; i < candles.length; i++) {
    prev = (prev * (length - 1) + trs[i]) / length;
    out[i] = prev;
  }
  return out;
}

export interface TechnicalSummary {
  rsi: number | null;
  rsiState: 'Overbought' | 'Oversold' | 'Neutral' | '—';
  macdState: 'Bullish' | 'Bearish' | 'Neutral' | '—';
  macdBias: number;
  maTrend: 'Bullish' | 'Bearish' | 'Neutral' | '—';
  maScore: number;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  ema20: number | null;
  atr: number | null;
  atrPercent: number | null;
  bias: 'Bullish' | 'Bearish' | 'Neutral';
  score: number;
  summary: string;
  lastClose: number;
}

export function computeTechnicalSummary(candles: Candle[]): TechnicalSummary {
  const closes = candles.map((c) => c.close);
  const last = closes[closes.length - 1] ?? 0;
  const rsiSeries = rsi(closes, 14);
  const rsiValue = [...rsiSeries].reverse().find((v) => v !== null) ?? null;
  const macdResult = macd(closes);
  const macdValue = [...macdResult.macd].reverse().find((v) => v !== null) ?? null;
  const signalValue = [...macdResult.signal].reverse().find((v) => v !== null) ?? null;
  const sma20 = [...sma(closes, 20)].reverse().find((v) => v !== null) ?? null;
  const sma50 = [...sma(closes, 50)].reverse().find((v) => v !== null) ?? null;
  const sma200 = [...sma(closes, 200)].reverse().find((v) => v !== null) ?? null;
  const ema20 = [...ema(closes, 20)].reverse().find((v) => v !== null) ?? null;
  const atrValue = [...atr(candles, 14)].reverse().find((v) => v !== null) ?? null;

  let score = 0;
  if (sma20 !== null && last > sma20) score += 1;
  if (sma20 !== null && last < sma20) score -= 1;
  if (sma50 !== null && last > sma50) score += 1;
  if (sma50 !== null && last < sma50) score -= 1;
  if (sma200 !== null && last > sma200) score += 1;
  if (sma200 !== null && last < sma200) score -= 1;
  if (sma50 !== null && sma200 !== null) {
    if (sma50 > sma200) score += 1;
    else if (sma50 < sma200) score -= 1;
  }

  let macdBias = 0;
  if (macdValue !== null && signalValue !== null) {
    macdBias = macdValue > signalValue ? 1 : macdValue < signalValue ? -1 : 0;
  }
  score += macdBias;

  let rsiScore = 0;
  if (rsiValue !== null) {
    if (rsiValue > 55) rsiScore = 1;
    else if (rsiValue < 45) rsiScore = -1;
  }
  score += rsiScore;

  const rsiState =
    rsiValue === null
      ? '—'
      : rsiValue >= 70
        ? 'Overbought'
        : rsiValue <= 30
          ? 'Oversold'
          : 'Neutral';

  const macdState =
    macdValue === null || signalValue === null
      ? '—'
      : macdValue > signalValue
        ? 'Bullish'
        : macdValue < signalValue
          ? 'Bearish'
          : 'Neutral';

  const maScore =
    (sma20 !== null && last > sma20 ? 1 : 0) +
    (sma50 !== null && last > sma50 ? 1 : 0) +
    (sma200 !== null && last > sma200 ? 1 : 0) -
    (sma20 !== null && last < sma20 ? 1 : 0) -
    (sma50 !== null && last < sma50 ? 1 : 0) -
    (sma200 !== null && last < sma200 ? 1 : 0);

  const maTrend = maScore >= 2 ? 'Bullish' : maScore <= -2 ? 'Bearish' : 'Neutral';
  const bias = score >= 3 ? 'Bullish' : score <= -3 ? 'Bearish' : 'Neutral';

  return {
    rsi: rsiValue === null ? null : Number(rsiValue.toFixed(1)),
    rsiState,
    macdState,
    macdBias,
    maTrend,
    maScore,
    sma20: sma20 === null ? null : Number(sma20),
    sma50: sma50 === null ? null : Number(sma50),
    sma200: sma200 === null ? null : Number(sma200),
    ema20: ema20 === null ? null : Number(ema20),
    atr: atrValue === null ? null : Number(atrValue),
    atrPercent:
      atrValue !== null && last > 0 ? Number(((atrValue / last) * 100).toFixed(2)) : null,
    bias,
    score,
    summary:
      bias === 'Bullish'
        ? 'Indicators lean bullish. Momentum and trend are aligned; this is not financial advice.'
        : bias === 'Bearish'
          ? 'Indicators lean bearish. Momentum and trend are weak; this is not financial advice.'
          : 'Signals are mixed. Momentum and trend disagree; this is not financial advice.',
    lastClose: last,
  };
}
