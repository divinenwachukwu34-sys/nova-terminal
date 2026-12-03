export type MarketCategory = 'crypto' | 'forex' | 'stock';

export type DataSource = 'live' | 'delayed' | 'simulated';

export interface SymbolMeta {
  /** Display symbol, e.g. BTC/USDT */
  symbol: string;
  /** Compact name used in URLs / API params base, e.g. BTC */
  code: string;
  name: string;
  category: MarketCategory;
  base: string;
  quote: string;
  binanceSymbol?: string;
  /** Reference price used by the deterministic simulator (forex + stocks, crisis fallback for crypto). */
  basePrice: number;
  /** Relative amplitude of the simulated random walk. */
  volatility: number;
  pricePrecision: number;
  qtyPrecision: number;
  /** Baseline notional volume used for simulated tickers. */
  liquidity: number;
}

export interface Candle {
  time: number; // unix seconds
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
  marketStatus: 'LIVE' | 'DELAYED' | 'SIMULATED' | 'MARKET CLOSED';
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

export type OrderSide = 'buy' | 'sell';
export type OrderType = 'market' | 'limit';
export type PositionSide = 'long' | 'short';

export interface PaperPosition {
  id: string;
  symbol: string;
  side: PositionSide;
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
  side: OrderSide;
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
  side: PositionSide;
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

export interface PaperState {
  initialBalance: number;
  cash: number;
  realizedPnl: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
  trades: PaperTrade[];
  equity: EquityPoint[];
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
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface UserRecord extends PublicUser {
  passwordHash: string;
}

export interface ResetTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  used: boolean;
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
  sentiment: {
    value: number | null;
    label: string | null;
    source: string;
  };
  gainers: Ticker[];
  losers: Ticker[];
  volumeLeaders: Ticker[];
  heatmap: Ticker[];
  trending: Ticker[];
  updatedAt: number;
}
