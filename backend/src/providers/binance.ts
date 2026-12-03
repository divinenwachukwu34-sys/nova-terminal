import { config } from '../config';
import type { Candle } from '../types';
import { INTERVAL_MS, isInterval, type Interval } from '../lib/symbols';

interface CacheEntry<T> {
  expires: number;
  value: T;
}

const cache = new Map<string, CacheEntry<unknown>>();

async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await loader();
  cache.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

async function getJson<T>(path: string, timeoutMs = 9000): Promise<T> {
  const bases = [config.binanceRest, 'https://api.binance.com'].filter(
    (base, i, arr) => arr.indexOf(base) === i,
  );
  let lastError: unknown;
  for (const base of bases) {
    try {
      const res = await fetch(`${base}${path}`, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'user-agent': 'NovaTerminal/1.0', accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`Binance responded ${res.status}`);
      return (await res.json()) as T;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Binance unreachable');
}

interface RawKline extends Array<string | number> {}

/** Public Binance klines → normalized candles. Throws if the feed is unreachable. */
export async function fetchBinanceCandles(
  binanceSymbol: string,
  interval: Interval,
  limit = 500,
): Promise<Candle[]> {
  const safeLimit = Math.min(Math.max(limit, 20), 1000);
  const key = `klines:${binanceSymbol}:${interval}:${safeLimit}`;
  const ttl = interval === '1d' || interval === '1w' || interval === '1M' ? 120_000 : 20_000;
  return cached(key, ttl, async () => {
    const rows = await getJson<RawKline[]>(
      `/api/v3/klines?symbol=${encodeURIComponent(binanceSymbol)}&interval=${interval}&limit=${safeLimit}`,
    );
    return rows.map((row) => ({
      time: Math.floor(Number(row[0]) / 1000),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }));
  });
}

export interface Binance24hTicker {
  symbol: string;
  lastPrice: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
}

export async function fetchBinance24h(): Promise<Binance24hTicker[]> {
  return cached('ticker24h', 20_000, () =>
    getJson<Binance24hTicker[]>('/api/v3/ticker/24hr'),
  );
}

export async function fetchBinancePrice(binanceSymbol: string): Promise<number | null> {
  try {
    const data = await cached(
      `price:${binanceSymbol}`,
      4_000,
      () => getJson<{ price: string }>(`/api/v3/ticker/price?symbol=${binanceSymbol}`),
    );
    return Number(data.price);
  } catch {
    return null;
  }
}

export interface BinanceCandleRaw {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Sparkline closes (cache is intentionally generous — sparklines are decorations). */
export async function fetchBinanceSparkline(binanceSymbol: string, points = 32): Promise<number[]> {
  return cached(`spark:${binanceSymbol}:${points}`, 240_000, async () => {
    const interval = '30m';
    const rows = await getJson<RawKline[]>(
      `/api/v3/klines?symbol=${encodeURIComponent(binanceSymbol)}&interval=${interval}&limit=${points}`,
    );
    return rows.map((row) => Number(row[4]));
  });
}

/** Used by the simulated fallback to construct consistent volume buckets. */
export function intervalToMs(interval: string): number {
  return isInterval(interval) ? INTERVAL_MS[interval] : INTERVAL_MS['1h'];
}
