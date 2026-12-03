import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, rateLimit } from '../middleware/common';
import { getMeta, isInterval, SYMBOLS } from '../lib/symbols';
import { marketService } from '../services/marketService';
import { newsService } from '../services/newsService';
import { calendarService } from '../services/calendarService';
import type { Candle, Ticker } from '../types';

const router = Router();
const marketLimiter = rateLimit({ windowMs: 60_000, max: 240, name: 'markets' });

const screenerCache = new Map<string, { value: ScreenerRow[]; expires: number }>();

interface ScreenerRow {
  symbol: string;
  name: string;
  category: string;
  price: number;
  change24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  quoteVolume24h: number;
  rsi14: number | null;
  sma50: number | null;
  sma200: number | null;
  ema20: number | null;
  maTrend: 'bullish' | 'bearish' | 'neutral' | null;
  source: string;
  marketStatus: string;
}

function sma(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function ema(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let value = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) value = values[i] * k + value * (1 - k);
  return value;
}

function rsi(values: number[], period = 14): number | null {
  if (values.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

async function screenerRows(category?: string): Promise<ScreenerRow[]> {
  const tickers = await marketService.getTickers(category);
  const rows: ScreenerRow[] = [];

  // Fetch candles with bounded concurrency to be kind to the public API.
  const queue = [...tickers];
  const jobs: Promise<void>[] = [];
  const worker = async () => {
    for (;;) {
      const ticker = queue.shift();
      if (!ticker) return;
      let candles: Candle[] = [];
      try {
        const response = await marketService.getCandles(ticker.symbol, '1h', 220);
        candles = response?.candles ?? [];
      } catch {
        candles = [];
      }
      const closes = candles.map((c) => c.close);
      const sma50 = sma(closes, 50);
      const sma200 = sma(closes, 200);
      const ema20 = ema(closes, 20);
      let trend: ScreenerRow['maTrend'] = null;
      if (sma50 !== null && sma200 !== null) {
        if (sma50 > sma200) trend = 'bullish';
        else if (sma50 < sma200) trend = 'bearish';
        else trend = 'neutral';
      }
      rows.push({
        symbol: ticker.symbol,
        name: ticker.name,
        category: ticker.category,
        price: ticker.price,
        change24h: ticker.change24h,
        high24h: ticker.high24h,
        low24h: ticker.low24h,
        volume24h: ticker.volume24h,
        quoteVolume24h: ticker.quoteVolume24h,
        rsi14: rsi(closes) === null ? null : Number((rsi(closes) as number).toFixed(2)),
        sma50: sma50 === null ? null : Number(sma50.toFixed(6)),
        sma200: sma200 === null ? null : Number(sma200.toFixed(6)),
        ema20: ema20 === null ? null : Number(ema20.toFixed(6)),
        maTrend: trend,
        source: ticker.source,
        marketStatus: ticker.marketStatus,
      });
    }
  };
  jobs.push(...Array.from({ length: 6 }, worker));
  await Promise.all(jobs);
  return rows.sort((a, b) => b.quoteVolume24h - a.quoteVolume24h);
}

router.get(
  '/tickers',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const tickers = await marketService.getTickers(category);
    res.json({ tickers, updatedAt: Date.now() });
  }),
);

router.get(
  '/candles',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const symbol = String(req.query.symbol ?? '');
    const interval = String(req.query.interval ?? '1h');
    const limit = Math.min(Math.max(Number(req.query.limit ?? 500) || 500, 50), 1000);
    if (!getMeta(symbol)) return res.status(404).json({ error: 'Unknown instrument' });
    if (!isInterval(interval)) return res.status(400).json({ error: 'Unsupported interval' });
    const data = await marketService.getCandles(symbol, interval, limit);
    if (!data) return res.status(404).json({ error: 'Data unavailable' });
    return res.json(data);
  }),
);

router.get(
  '/overview',
  marketLimiter,
  asyncHandler(async (_req, res) => {
    const overview = await marketService.getOverview();
    res.json(overview);
  }),
);

router.get(
  '/search',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? '');
    res.json({ results: marketService.search(q) });
  }),
);

router.get(
  '/symbols',
  marketLimiter,
  asyncHandler(async (_req, res) => {
    res.json({
      symbols: SYMBOLS.map((s) => ({
        symbol: s.symbol,
        name: s.name,
        category: s.category,
        pricePrecision: s.pricePrecision,
        qtyPrecision: s.qtyPrecision,
      })),
      intervals: marketService.intervals,
    });
  }),
);

router.get(
  '/sparklines',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const raw = String(req.query.symbols ?? '');
    const symbols = raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 40);
    const entries = await Promise.all(
      symbols.map(async (symbol) => [symbol, await marketService.getSparkline(symbol)] as const),
    );
    const sparklines: Record<string, { source: string; closes: number[] }> = {};
    for (const [symbol, data] of entries) {
      if (data) sparklines[symbol] = { source: data.source, closes: data.closes };
    }
    res.json({ sparklines });
  }),
);

router.get(
  '/screener',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const key = category || 'all';
    const hit = screenerCache.get(key);
    if (hit && hit.expires > Date.now()) {
      return res.json({ rows: hit.value, cached: true, updatedAt: Date.now() });
    }
    const rows = await screenerRows(category);
    screenerCache.set(key, { value: rows, expires: Date.now() + 120_000 });
    return res.json({ rows, cached: false, updatedAt: Date.now() });
  }),
);

router.get(
  '/news',
  marketLimiter,
  asyncHandler(async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    try {
      const articles = await newsService.get(category);
      res.json({ articles, updatedAt: Date.now(), available: articles.length > 0 });
    } catch (error) {
      res.json({
        articles: [],
        updatedAt: Date.now(),
        available: false,
        error: (error as Error).message,
      });
    }
  }),
);

router.get(
  '/calendar',
  marketLimiter,
  asyncHandler(async (_req, res) => {
    try {
      const events = await calendarService.get();
      res.json({ events, updatedAt: Date.now(), available: events.length > 0 });
    } catch (error) {
      res.json({
        events: [],
        updatedAt: Date.now(),
        available: false,
        error: (error as Error).message,
      });
    }
  }),
);

router.get(
  '/status',
  asyncHandler(async (_req, res) => {
    const tickers = marketService.snapshot();
    const live = tickers.filter((t) => t.source === 'live').length;
    const simulated = tickers.filter((t) => t.source === 'simulated').length;
    res.json({
      ok: true,
      live,
      simulated,
      instruments: tickers.length,
      cryptoTickers: tickers.filter((t) => t.category === 'crypto').length,
      serverTime: Date.now(),
    } satisfies Record<string, unknown>);
  }),
);

export default router;
