import { useEffect, useRef, useState } from 'react';
import type { Candle, CandleResponse, Timeframe } from '../types';
import { api, fetchBinanceCandlesDirect } from '../services/api';
import { timeframeToInterval } from '../lib/catalog';
import { useMarketStore } from '../stores/marketStore';

interface CacheEntry {
  data: CandleResponse;
  at: number;
}

const candleCache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CandleResponse>>();

function isCrypto(symbol: string): boolean {
  return symbol.endsWith('USDT');
}

async function loadCandles(
  symbol: string,
  interval: Timeframe,
  limit: number,
  force = false,
): Promise<CandleResponse> {
  const key = `${symbol}:${interval}:${limit}`;
  const cached = candleCache.get(key);
  const ttl = 20_000;
  if (!force && cached && Date.now() - cached.at < ttl) return cached.data;

  const running = inflight.get(key);
  if (running) return running;

  const promise = (async () => {
    try {
      const data = await api.markets.candles(symbol, interval, limit);
      candleCache.set(key, { data, at: Date.now() });
      return data;
    } catch (error) {
      if (isCrypto(symbol)) {
        const data = await fetchBinanceCandlesDirect(symbol, interval, limit);
        candleCache.set(key, { data, at: Date.now() });
        return data;
      }
      throw error;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export function invalidateCandles(symbol?: string): void {
  if (!symbol) candleCache.clear();
  else {
    for (const key of candleCache.keys()) {
      if (key.startsWith(`${symbol}:`)) candleCache.delete(key);
    }
  }
}

export function useCandles(symbol: string, timeframe: Timeframe, limit = 500) {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [source, setSource] = useState<CandleResponse['source']>('live');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestId = useRef(0);
  const interval = timeframeToInterval(timeframe);

  useEffect(() => {
    let cancelled = false;
    const id = ++requestId.current;
    const cached = candleCache.get(`${symbol}:${interval}:${limit}`);
    if (cached) {
      setCandles(cached.data.candles);
      setSource(cached.data.source);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    loadCandles(symbol, interval, limit)
      .then((data) => {
        if (cancelled || id !== requestId.current) return;
        setCandles(data.candles);
        setSource(data.source);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled || id !== requestId.current) return;
        setError(err.message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, interval, limit, refreshKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setRefreshKey((k) => k + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return {
    candles,
    source,
    loading,
    error,
    refresh: () => {
      invalidateCandles(symbol);
      setRefreshKey((k) => k + 1);
    },
  };
}

/** Merge the live ticker into the last candle so the chart updates between REST polls. */
export function mergeLiveCandle(
  candles: Candle[],
  price: number,
  timeframe: Timeframe,
  updatedAt: number,
): Candle[] {
  if (!candles.length || !price || !Number.isFinite(price)) return candles;
  const stepSeconds = Math.round(
    ({ '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400, '1w': 604800, '1M': 2592000 } as Record<string, number>)[timeframe] ?? 3600,
  );
  const bucket = Math.floor(updatedAt / 1000 / stepSeconds) * stepSeconds;
  const last = candles[candles.length - 1];
  if (bucket > last.time) {
    return [
      ...candles,
      {
        time: bucket,
        open: price,
        high: price,
        low: price,
        close: price,
        volume: last.volume * 0.05,
      },
    ];
  }
  if (bucket === last.time) {
    const next = [...candles];
    next[next.length - 1] = {
      ...last,
      close: price,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
    };
    return next;
  }
  return candles;
}

export function useTickerFor(symbol: string) {
  return useMarketStore((state) => state.tickers[symbol]);
}
