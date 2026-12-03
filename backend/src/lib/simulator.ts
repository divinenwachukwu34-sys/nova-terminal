import type { Candle, SymbolMeta, Ticker } from '../types';
import { INTERVAL_MS, type Interval } from './symbols';

/**
 * Deterministic market simulator.
 *
 * This is used ONLY for markets where a keyless real-time feed is not available
 * (spot forex / equities) and as a clearly-labelled fallback if the public crypto
 * feed is unreachable. Values are generated from a seeded multi-octave value-noise
 * function, so the frontend and backend see the exact same price for a given
 * timestamp without any shared state. The UI always labels this data SIMULATED.
 */

const EPOCH = Date.UTC(2024, 0, 1);
const DAY = 86_400_000;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): number {
  let a = seed >>> 0;
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Continuous value noise in [0,1). */
function noise(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = smoothstep(x - i);
  const a = mulberry32(seed ^ Math.imul(i, 374761393));
  const b = mulberry32(seed ^ Math.imul(i + 1, 374761393));
  return a + (b - a) * f;
}

/** Long-horizon drift so charts trend instead of looking like pure static. */
function drift(seed: number, days: number, amplitude: number): number {
  const phase = (seed % 1000) / 159.15;
  return (
    amplitude *
    (0.55 * Math.sin(days / 41 + phase) +
      0.3 * Math.sin(days / 11.3 + phase * 2.1) +
      0.15 * Math.sin(days / 3.7 + phase * 3.3))
  );
}

/** Price at an arbitrary timestamp (ms). Continuous & deterministic. */
export function simulatedPrice(meta: SymbolMeta, timestamp: number): number {
  const seed = hashString(meta.symbol);
  const days = (timestamp - EPOCH) / DAY;
  const minutes = (timestamp - EPOCH) / 60_000;

  const slow = noise(seed, days / 29) - 0.5;
  const mid = noise(seed + 17, days / 6.3) - 0.5;
  const fast = noise(seed + 41, days / 1.4) - 0.5;
  const intraday = noise(seed + 73, minutes / 47) - 0.5;
  const micro = noise(seed + 97, minutes / 4.3) - 0.5;

  const ret =
    meta.volatility * 2 * (0.5 * slow + 0.26 * mid + 0.14 * fast + 0.07 * intraday + 0.03 * micro) +
    drift(seed, days, meta.volatility * 0.55);

  return Math.max(meta.basePrice * 0.05, meta.basePrice * (1 + ret));
}

function round(value: number, precision: number): number {
  const p = Math.pow(10, Math.min(precision, 8));
  return Math.round(value * p) / p;
}

/** US equity session check (NYSE hours, approximated with DST-safe ET formatting). */
export function isUsMarketOpen(now = Date.now()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(now));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = get('weekday');
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const minutes = hour * 60 + minute;
  return minutes >= 9 * 60 + 30 && minutes < 16 * 60;
}

function lastEquityClose(now: number): number {
  // Walk backwards to the most recent weekday 16:00 ET approximated in UTC.
  // For a simulation this level of fidelity is sufficient and always labelled.
  const d = new Date(now);
  d.setUTCHours(21, 0, 0, 0);
  for (let i = 0; i < 10; i++) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6 && d.getTime() <= now) return d.getTime();
    d.setUTCDate(d.getUTCDate() - 1);
    d.setUTCHours(21, 0, 0, 0);
  }
  return now;
}

/** Effective price used for live tickers (stocks freeze when the session is closed). */
export function effectivePrice(meta: SymbolMeta, now = Date.now()): number {
  if (meta.category === 'stock' && !isUsMarketOpen(now)) {
    return simulatedPrice(meta, lastEquityClose(now));
  }
  return simulatedPrice(meta, now);
}

export function simulatedTicker(meta: SymbolMeta, now = Date.now()): Ticker {
  const price = effectivePrice(meta, now);
  const prev = meta.category === 'stock' && !isUsMarketOpen(now)
    ? simulatedPrice(meta, lastEquityClose(now) - DAY)
    : simulatedPrice(meta, now - DAY);
  const changeAbs = price - prev;
  const change = prev === 0 ? 0 : (changeAbs / prev) * 100;
  const vol = Math.abs(change) / 100 + meta.volatility * 0.8;
  const high = Math.max(price, prev) * (1 + vol * 0.35);
  const low = Math.min(price, prev) * (1 - vol * 0.35);
  const baseVolume = meta.liquidity / Math.max(price, 1e-9);
  const volume = baseVolume * (0.55 + noise(hashString(meta.symbol), now / 3_600_000) * 0.9);

  return {
    symbol: meta.symbol,
    name: meta.name,
    category: meta.category,
    price: round(price, meta.pricePrecision),
    change24h: Number(change.toFixed(2)),
    changeAbs24h: round(changeAbs, meta.pricePrecision),
    high24h: round(high, meta.pricePrecision),
    low24h: round(low, meta.pricePrecision),
    volume24h: round(volume, 0),
    quoteVolume24h: round(volume * price, 0),
    source: 'simulated',
    marketStatus:
      meta.category === 'stock' && !isUsMarketOpen(now) ? 'MARKET CLOSED' : 'SIMULATED',
    updatedAt: now,
  };
}

export function simulatedCandles(
  meta: SymbolMeta,
  interval: Interval,
  limit: number,
  now = Date.now(),
): Candle[] {
  const step = INTERVAL_MS[interval];
  const end = Math.floor(now / step) * step;
  const candles: Candle[] = [];
  const seed = hashString(meta.symbol);

  for (let i = limit; i >= 1; i--) {
    const t = end - i * step;
    const next = t + step;
    const samples = [t, t + step * 0.18, t + step * 0.36, t + step * 0.54, t + step * 0.72, t + step * 0.9];
    const prices = samples.map((s) => simulatedPrice(meta, s));
    const open = simulatedPrice(meta, t);
    const close = simulatedPrice(meta, next);
    const hi = Math.max(open, close, ...prices);
    const lo = Math.min(open, close, ...prices);
    const wick = meta.volatility * 0.16 * (0.3 + noise(seed + 11, t / step));
    const high = hi * (1 + wick);
    const low = lo * (1 - wick);
    const range = Math.max(high - low, 1e-9);
    const volume =
      (meta.liquidity / Math.max(close, 1e-9)) *
      (step / 60_000) *
      (0.35 + noise(seed + 31, t / step) * 1.1) *
      (0.6 + (range / Math.max(close, 1e-9)) * 22);

    candles.push({
      time: Math.floor(t / 1000),
      open: round(open, meta.pricePrecision),
      high: round(high, meta.pricePrecision),
      low: round(low, meta.pricePrecision),
      close: round(close, meta.pricePrecision),
      volume: round(volume, 2),
    });
  }

  return candles;
}
