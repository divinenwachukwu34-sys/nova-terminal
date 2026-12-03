export type MarketCategory = 'crypto' | 'forex' | 'stock';
export type DataSource = 'live' | 'delayed' | 'simulated';

export type MarketStatus = 'LIVE' | 'DELAYED' | 'SIMULATED' | 'MARKET CLOSED';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CandleResponse {
  symbol: string;
  interval: string;
  source: DataSource;
  candles: Candle[];
  updatedAt: number;
}

export interface Ticker {
  symbol: string;
  name: string;
  category: MarketCategory;
  price: number;
  change24h: number;
  changeAbs24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  quoteVolume24h: number;
  source: DataSource;
  marketStatus: MarketStatus;
  updatedAt: number;
}

export interface WatchlistItem {
  id: string;
  symbol: string;
  sortOrder: number;
}

export interface Watchlist {
  id: string;
  name: string;
  userId: string;
  items: WatchlistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultTimeframe?: string;
  defaultChartType?: string;
  upColor?: string;
  downColor?: string;
  accent?: string;
  compactWatchlist?: boolean;
  reduceMotion?: boolean;
  currency?: string;
  drawings?: Record<string, unknown[]>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface ScreenerRow {
  symbol: string;
  name: string;
  category: MarketCategory;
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

export interface MarketOverview {
  global: {
    totalMarketCap: number | null;
    totalVolume: number | null;
    btcDominance: number | null;
    ethDominance: number | null;
    marketCapChange24h: number | null;
    updatedAt: number | null;
    source: string;
  };
  sentiment: { value: number | null; label: string | null; source: string };
  gainers: Ticker[];
  losers: Ticker[];
  volumeLeaders: Ticker[];
  heatmap: Ticker[];
  trending: Ticker[];
  updatedAt: number;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  quantity: number;
  entryPrice: number;
  margin: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: string;
}

export interface PaperOrder {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: 'limit';
  quantity: number;
  limitPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  status: 'pending' | 'filled' | 'cancelled';
  createdAt: string;
}

export interface PaperTrade {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  reason: 'manual' | 'stop-loss' | 'take-profit';
  openedAt: string;
  closedAt: string;
}

export interface EquityPoint {
  t: number;
  v: number;
}

export interface PaperSnapshot {
  initialBalance: number;
  cash: number;
  realizedPnl: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
  trades: PaperTrade[];
  equity: EquityPoint[];
  updatedAt: string;
  prices: Record<string, number>;
  unrealizedPnl: number;
  totalEquity: number;
  buyingPower: number;
  returnPct: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  summary?: string;
  publishedAt: string;
  category: 'crypto' | 'forex' | 'stocks' | 'markets';
  symbols: string[];
}

export interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  impact: 'high' | 'medium' | 'low';
  date: string;
  actual?: string;
  forecast?: string;
  previous?: string;
  category?: string;
}

export interface TickerMessage {
  type: 'tickers';
  tickers: Ticker[];
  at: number;
}

export type Timeframe = '1m' | '3m' | '5m' | '15m' | '30m' | '1h' | '2h' | '4h' | '1d' | '1w' | '1M';

export type ChartType = 'candles' | 'hollow' | 'bars' | 'line' | 'area' | 'baseline';

export type DrawingTool =
  | 'trend'
  | 'horizontal'
  | 'vertical'
  | 'rectangle'
  | 'fib'
  | 'text'
  | 'price';

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface Drawing {
  id: string;
  symbol: string;
  type: DrawingTool;
  color: string;
  points: DrawingPoint[];
  text?: string;
  price?: number;
  time?: number;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  type: 'price' | 'percent' | 'rsi';
  condition: 'above' | 'below';
  value: number;
  createdAt: string;
  triggeredAt?: string;
  enabled: boolean;
}

export interface ChartMeta {
  symbol: string;
  name: string;
  category: MarketCategory;
  precision: number;
  qtyPrecision: number;
  code: string;
  base: string;
  quote: string;
}
