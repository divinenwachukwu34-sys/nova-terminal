import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChartType, Ticker, Timeframe } from '../types';
import { timeframeToInterval, TIMEFRAMES } from '../lib/catalog';

export type FeedStatus = 'connecting' | 'live' | 'degraded' | 'offline';

interface MarketState {
  tickers: Record<string, Ticker>;
  selectedSymbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  feedStatus: FeedStatus;
  feedMode: 'websocket' | 'polling' | 'offline';
  lastUpdate: number;
  ingest: (tickers: Ticker[]) => void;
  setSelectedSymbol: (symbol: string) => void;
  setTimeframe: (timeframe: Timeframe) => void;
  setChartType: (chartType: ChartType) => void;
  setFeedStatus: (status: FeedStatus, mode?: MarketState['feedMode']) => void;
}

export const useMarketStore = create<MarketState>()(
  persist(
    (set, get) => ({
      tickers: {},
      selectedSymbol: 'BTC/USDT',
      timeframe: '15m',
      chartType: 'candles',
      feedStatus: 'connecting',
      feedMode: 'offline',
      lastUpdate: 0,
      ingest: (incoming) => {
        if (!incoming.length) return;
        const next = { ...get().tickers };
        for (const ticker of incoming) next[ticker.symbol] = ticker;
        set({ tickers: next, lastUpdate: Date.now() });
      },
      setSelectedSymbol: (symbol) => set({ selectedSymbol: symbol }),
      setTimeframe: (timeframe) => {
        const safe = TIMEFRAMES.some((t) => t.value === timeframe) ? timeframe : timeframeToInterval(timeframe);
        set({ timeframe: safe });
      },
      setChartType: (chartType) => set({ chartType }),
      setFeedStatus: (feedStatus, feedMode) =>
        set((state) => ({ feedStatus, feedMode: feedMode ?? state.feedMode })),
    }),
    {
      name: 'nova-market',
      partialize: (state) => ({
        selectedSymbol: state.selectedSymbol,
        timeframe: state.timeframe,
        chartType: state.chartType,
      }),
    },
  ),
);
