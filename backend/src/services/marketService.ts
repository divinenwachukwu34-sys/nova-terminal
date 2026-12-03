import { config } from '../config';
import type {
  Candle,
  CandleResponse,
  MarketOverview,
  SymbolMeta,
  Ticker,
} from '../types';
import {
  CRYPTO_SYMBOLS,
  INTERVALS,
  SYMBOLS,
  getMeta,
  isInterval,
  type Interval,
} from '../lib/symbols';
import {
  effectivePrice,
  simulatedCandles,
  simulatedPrice,
  simulatedTicker,
} from '../lib/simulator';
import {
  fetchBinance24h,
  fetchBinanceCandles,
  fetchBinancePrice,
  fetchBinanceSparkline,
} from '../providers/binance';

const tickers = new Map<string, Ticker>();
let lastCryptoError = 0;

function tickerFromBinance(meta: SymbolMeta, raw: Awaited<ReturnType<typeof fetchBinance24h>>[number]): Ticker {
  return {
    symbol: meta.symbol,
    name: meta.name,
    category: meta.category,
    price: Number(raw.lastPrice),
    change24h: Number(Number(raw.priceChangePercent).toFixed(2)),
    changeAbs24h: Number(raw.priceChange),
    high24h: Number(raw.highPrice),
    low24h: Number(raw.lowPrice),
    volume24h: Number(raw.volume),
    quoteVolume24h: Number(raw.quoteVolume),
    source: 'live',
    marketStatus: 'LIVE',
    updatedAt: Date.now(),
  };
}

async function refreshCrypto(): Promise<void> {
  try {
    const raw = await fetchBinance24h();
    const bySymbol = new Map(raw.map((t) => [t.symbol, t]));
    for (const meta of CRYPTO_SYMBOLS) {
      if (!meta.binanceSymbol) continue;
      const row = bySymbol.get(meta.binanceSymbol);
      if (!row) continue;
      const existing = tickers.get(meta.symbol);
      const next = tickerFromBinance(meta, row);
      // Preserve the freshest websocket price if we have one.
      if (existing && existing.source === 'live' && existing.updatedAt > next.updatedAt - 15_000) {
        next.price = existing.price;
        next.updatedAt = existing.updatedAt;
        next.change24h = existing.change24h;
        next.changeAbs24h = existing.changeAbs24h;
      }
      tickers.set(meta.symbol, next);
    }
  } catch (error) {
    if (Date.now() - lastCryptoError > 30_000) {
      lastCryptoError = Date.now();
      // eslint-disable-next-line no-console
      console.warn('[nova:market] Binance REST unavailable, serving labelled simulated crypto data.', (error as Error).message);
    }
    for (const meta of CRYPTO_SYMBOLS) {
      if (!tickers.has(meta.symbol) || tickers.get(meta.symbol)?.source === 'live') {
        tickers.set(meta.symbol, simulatedTicker(meta));
      }
    }
  }
}

function refreshSimulated(): void {
  for (const meta of SYMBOLS) {
    if (meta.category === 'crypto') continue;
    tickers.set(meta.symbol, simulatedTicker(meta));
  }
}

export function applyLiveBinanceTicker(
  binanceSymbol: string,
  price: number,
  open: number,
  high: number,
  low: number,
  volume: number,
  quoteVolume: number,
): Ticker | null {
  const meta = SYMBOLS.find((s) => s.binanceSymbol === binanceSymbol);
  if (!meta) return null;
  const changeAbs = price - open;
  const ticker: Ticker = {
    symbol: meta.symbol,
    name: meta.name,
    category: 'crypto',
    price,
    change24h: open ? Number(((changeAbs / open) * 100).toFixed(2)) : 0,
    changeAbs24h: Number(changeAbs.toFixed(8)),
    high24h: high,
    low24h: low,
    volume24h: volume,
    quoteVolume24h: quoteVolume,
    source: 'live',
    marketStatus: 'LIVE',
    updatedAt: Date.now(),
  };
  tickers.set(meta.symbol, ticker);
  return ticker;
}

export const marketService = {
  start(): void {
    for (const meta of SYMBOLS) {
      if (!tickers.has(meta.symbol)) {
        tickers.set(meta.symbol, simulatedTicker(meta));
      }
    }
    void refreshCrypto();
    refreshSimulated();
    setInterval(() => void refreshCrypto(), 25_000).unref?.();
    setInterval(refreshSimulated, 3_000).unref?.();
  },

  async getTickers(category?: string): Promise<Ticker[]> {
    if (category !== 'forex' && category !== 'stock') {
      await refreshCrypto().catch(() => undefined);
    }
    refreshSimulated();
    const all = Array.from(tickers.values());
    const filtered = category ? all.filter((t) => t.category === category) : all;
    return filtered.sort((a, b) => b.quoteVolume24h - a.quoteVolume24h);
  },

  async getTicker(symbol: string): Promise<Ticker | null> {
    const meta = getMeta(symbol);
    if (!meta) return null;
    if (meta.category === 'crypto') await refreshCrypto().catch(() => undefined);
    else if (!tickers.has(meta.symbol)) tickers.set(meta.symbol, simulatedTicker(meta));
    return tickers.get(meta.symbol) ?? null;
  },

  /** Execution price for paper orders (fresh for crypto, frozen outside equity hours). */
  async getExecutionPrice(symbol: string): Promise<number | null> {
    const meta = getMeta(symbol);
    if (!meta) return null;
    if (meta.category === 'crypto' && meta.binanceSymbol) {
      const price = await fetchBinancePrice(meta.binanceSymbol);
      if (price && Number.isFinite(price)) return price;
      const fallback = tickers.get(meta.symbol)?.price ?? simulatedPrice(meta, Date.now());
      return fallback;
    }
    return effectivePrice(meta);
  },

  async getCandles(symbol: string, interval: string, limit = 500): Promise<CandleResponse | null> {
    const meta = getMeta(symbol);
    if (!meta) return null;
    const safeInterval: Interval = isInterval(interval) ? interval : '1h';
    const safeLimit = Math.min(Math.max(limit, 50), 1000);

    if (meta.category === 'crypto' && meta.binanceSymbol) {
      try {
        const candles = await fetchBinanceCandles(meta.binanceSymbol, safeInterval, safeLimit);
        if (candles.length) {
          return {
            symbol: meta.symbol,
            interval: safeInterval,
            source: 'live',
            candles,
            updatedAt: Date.now(),
          };
        }
      } catch {
        // fall through to labelled simulation
      }
    }

    return {
      symbol: meta.symbol,
      interval: safeInterval,
      source: 'simulated',
      candles: simulatedCandles(meta, safeInterval, safeLimit),
      updatedAt: Date.now(),
    };
  },

  async getSparkline(symbol: string): Promise<{ symbol: string; source: string; closes: number[] } | null> {
    const meta = getMeta(symbol);
    if (!meta) return null;
    if (meta.category === 'crypto' && meta.binanceSymbol) {
      try {
        const closes = await fetchBinanceSparkline(meta.binanceSymbol, 32);
        if (closes.length) return { symbol, source: 'live', closes };
      } catch {
        // simulated fallback below
      }
    }
    const candles = simulatedCandles(meta, '30m', 32);
    return { symbol, source: 'simulated', closes: candles.map((c) => c.close) };
  },

  async getOverview(): Promise<MarketOverview> {
    await refreshCrypto().catch(() => undefined);
    refreshSimulated();

    const global = await fetchGlobal().catch(() => null);
    const sentiment = await fetchSentiment().catch(() => null);
    const crypto = Array.from(tickers.values()).filter((t) => t.category === 'crypto');
    const liquid = crypto.filter((t) => t.quoteVolume24h > 1_000_000);
    const ranked = [...liquid].sort((a, b) => b.change24h - a.change24h);

    return {
      global: global ?? {
        totalMarketCap: null,
        totalVolume: null,
        btcDominance: null,
        ethDominance: null,
        marketCapChange24h: null,
        updatedAt: null,
        source: 'unavailable',
      },
      sentiment: sentiment ?? { value: null, label: null, source: 'unavailable' },
      gainers: ranked.slice(0, 6),
      losers: ranked.slice(-6).reverse(),
      volumeLeaders: [...liquid].sort((a, b) => b.quoteVolume24h - a.quoteVolume24h).slice(0, 6),
      heatmap: [...liquid].sort((a, b) => b.quoteVolume24h - a.quoteVolume24h).slice(0, 28),
      trending: [...liquid]
        .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h))
        .slice(0, 6),
      updatedAt: Date.now(),
    };
  },

  search(query: string): Array<Pick<SymbolMeta, 'symbol' | 'name' | 'category' | 'basePrice'>> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return SYMBOLS.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q),
    )
      .slice(0, 12)
      .map((s) => ({ symbol: s.symbol, name: s.name, category: s.category, basePrice: s.basePrice }));
  },

  /** Used by the websocket layer to seed a new client. */
  snapshot(): Ticker[] {
    return Array.from(tickers.values());
  },

  intervals: INTERVALS,
};

interface CoinGeckoGlobal {
  data: {
    total_market_cap: Record<string, number>;
    total_volume: Record<string, number>;
    market_cap_percentage: Record<string, number>;
    market_cap_change_percentage_24h_usd: number;
    updated_at: number;
  };
}

let globalCache: { value: MarketOverview['global']; expires: number } | null = null;

async function fetchGlobal(): Promise<MarketOverview['global']> {
  if (globalCache && globalCache.expires > Date.now()) return globalCache.value;
  const res = await fetch('https://api.coingecko.com/api/v3/global', {
    signal: AbortSignal.timeout(10_000),
    headers: { accept: 'application/json', 'user-agent': 'NovaTerminal/1.0' },
  });
  if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
  const json = (await res.json()) as CoinGeckoGlobal;
  const value: MarketOverview['global'] = {
    totalMarketCap: json.data.total_market_cap.usd,
    totalVolume: json.data.total_volume.usd,
    btcDominance: json.data.market_cap_percentage.btc,
    ethDominance: json.data.market_cap_percentage.eth,
    marketCapChange24h: json.data.market_cap_change_percentage_24h_usd,
    updatedAt: json.data.updated_at * 1000,
    source: 'coingecko',
  };
  globalCache = { value, expires: Date.now() + 5 * 60_000 };
  return value;
}

let sentimentCache: { value: MarketOverview['sentiment']; expires: number } | null = null;

async function fetchSentiment(): Promise<MarketOverview['sentiment']> {
  if (sentimentCache && sentimentCache.expires > Date.now()) return sentimentCache.value;
  const res = await fetch('https://api.alternative.me/fng/?limit=1', {
    signal: AbortSignal.timeout(10_000),
    headers: { accept: 'application/json', 'user-agent': 'NovaTerminal/1.0' },
  });
  if (!res.ok) throw new Error(`Fear & Greed ${res.status}`);
  const json = (await res.json()) as {
    data: Array<{ value: string; value_classification: string }>;
  };
  const row = json.data?.[0];
  if (!row) throw new Error('No sentiment data');
  const value = {
    value: Number(row.value),
    label: row.value_classification,
    source: 'alternative.me',
  };
  sentimentCache = { value, expires: Date.now() + 10 * 60_000 };
  return value;
}

export { config as marketConfig };
