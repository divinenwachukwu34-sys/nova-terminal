import type { ChartMeta, ChartType, MarketCategory, Timeframe } from '../types';

export interface CatalogEntry extends ChartMeta {
  basePrice: number;
  volatility: number;
  liquidity: number;
}

function entry(
  symbol: string,
  name: string,
  category: MarketCategory,
  precision: number,
  qtyPrecision: number,
  basePrice: number,
): CatalogEntry {
  const [base, quote] = category === 'stock' ? [symbol, 'USD'] : symbol.split('/');
  return {
    symbol,
    code: category === 'forex' ? base + quote : base,
    name,
    category,
    base,
    quote,
    precision,
    qtyPrecision,
    basePrice,
    volatility: category === 'crypto' ? 0.62 : category === 'forex' ? 0.18 : 0.34,
    liquidity: category === 'crypto' ? 0.8 : category === 'forex' ? 0.95 : 0.7,
  };
}

export const CRYPTO: CatalogEntry[] = [
  entry('BTC/USDT', 'Bitcoin', 'crypto', 2, 5, 92000),
  entry('ETH/USDT', 'Ethereum', 'crypto', 2, 4, 3150),
  entry('SOL/USDT', 'Solana', 'crypto', 3, 3, 152),
  entry('BNB/USDT', 'BNB', 'crypto', 2, 3, 610),
  entry('XRP/USDT', 'XRP', 'crypto', 4, 1, 1.42),
  entry('DOGE/USDT', 'Dogecoin', 'crypto', 5, 1, 0.21),
  entry('ADA/USDT', 'Cardano', 'crypto', 4, 1, 0.56),
  entry('AVAX/USDT', 'Avalanche', 'crypto', 3, 3, 26.4),
  entry('LINK/USDT', 'Chainlink', 'crypto', 3, 3, 17.8),
  entry('DOT/USDT', 'Polkadot', 'crypto', 3, 2, 4.9),
  entry('LTC/USDT', 'Litecoin', 'crypto', 2, 3, 98),
  entry('TRX/USDT', 'TRON', 'crypto', 5, 1, 0.19),
  entry('TON/USDT', 'Toncoin', 'crypto', 3, 2, 4.2),
  entry('SUI/USDT', 'Sui', 'crypto', 4, 2, 2.1),
  entry('APT/USDT', 'Aptos', 'crypto', 3, 2, 7.4),
  entry('ARB/USDT', 'Arbitrum', 'crypto', 4, 2, 0.62),
  entry('OP/USDT', 'Optimism', 'crypto', 4, 2, 1.25),
  entry('NEAR/USDT', 'NEAR Protocol', 'crypto', 3, 2, 3.9),
  entry('INJ/USDT', 'Injective', 'crypto', 3, 2, 18.4),
  entry('PEPE/USDT', 'Pepe', 'crypto', 8, 0, 0.000011),
];

export const FOREX: CatalogEntry[] = [
  entry('EUR/USD', 'Euro / US Dollar', 'forex', 5, 2, 1.0865),
  entry('GBP/USD', 'British Pound / US Dollar', 'forex', 5, 2, 1.2715),
  entry('USD/JPY', 'US Dollar / Japanese Yen', 'forex', 3, 2, 151.45),
  entry('USD/CHF', 'US Dollar / Swiss Franc', 'forex', 5, 2, 0.8845),
  entry('AUD/USD', 'Australian Dollar / US Dollar', 'forex', 5, 2, 0.6625),
  entry('USD/CAD', 'US Dollar / Canadian Dollar', 'forex', 5, 2, 1.3655),
  entry('EUR/GBP', 'Euro / British Pound', 'forex', 5, 2, 0.8545),
  entry('XAU/USD', 'Gold Spot', 'forex', 2, 2, 2685.5),
];

export const STOCKS: CatalogEntry[] = [
  entry('AAPL', 'Apple Inc.', 'stock', 2, 2, 228.4),
  entry('TSLA', 'Tesla Inc.', 'stock', 2, 2, 352.6),
  entry('NVDA', 'NVIDIA Corp.', 'stock', 2, 2, 178.2),
  entry('MSFT', 'Microsoft Corp.', 'stock', 2, 2, 472.3),
  entry('AMZN', 'Amazon.com Inc.', 'stock', 2, 2, 218.8),
  entry('META', 'Meta Platforms Inc.', 'stock', 2, 2, 608.4),
  entry('GOOGL', 'Alphabet Inc.', 'stock', 2, 2, 196.7),
];

export const CATALOG: CatalogEntry[] = [...CRYPTO, ...FOREX, ...STOCKS];
export const CATALOG_MAP = new Map(CATALOG.map((s) => [s.symbol, s]));

export function metaFor(symbol: string): CatalogEntry | undefined {
  return CATALOG_MAP.get(symbol);
}

export function searchCatalog(query: string): CatalogEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return CATALOG.filter(
    (item) =>
      item.symbol.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q),
  ).slice(0, 14);
}

export const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: '1m', label: '1m' },
  { value: '3m', label: '3m' },
  { value: '5m', label: '5m' },
  { value: '15m', label: '15m' },
  { value: '30m', label: '30m' },
  { value: '1h', label: '1H' },
  { value: '2h', label: '2H' },
  { value: '4h', label: '4H' },
  { value: '1d', label: '1D' },
  { value: '1w', label: '1W' },
  { value: '1M', label: '1M' },
];

export const CHART_TYPES: { value: ChartType; label: string; icon: string }[] = [
  { value: 'candles', label: 'Candlestick', icon: 'candles' },
  { value: 'hollow', label: 'Hollow candles', icon: 'candles' },
  { value: 'bars', label: 'OHLC bars', icon: 'bars' },
  { value: 'line', label: 'Line', icon: 'line' },
  { value: 'area', label: 'Area', icon: 'area' },
  { value: 'baseline', label: 'Baseline', icon: 'baseline' },
];

export const ACCENTS: { id: string; label: string; color: string; cyan: string }[] = [
  { id: 'violet', label: 'Electric Violet', color: '#8B5CF6', cyan: '#22D3EE' },
  { id: 'cyan', label: 'Signal Cyan', color: '#22D3EE', cyan: '#8B5CF6' },
  { id: 'emerald', label: 'Terminal Green', color: '#22C55E', cyan: '#22D3EE' },
  { id: 'amber', label: 'Amber Desk', color: '#F59E0B', cyan: '#22D3EE' },
  { id: 'rose', label: 'Rose Tape', color: '#F43F5E', cyan: '#8B5CF6' },
];

export const DEFAULT_WATCHLIST = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'NVDA', 'EUR/USD', 'XAU/USD'];

export function timeframeMs(tf: Timeframe): number {
  const table: Record<Timeframe, number> = {
    '1m': 60_000,
    '3m': 180_000,
    '5m': 300_000,
    '15m': 900_000,
    '30m': 1_800_000,
    '1h': 3_600_000,
    '2h': 7_200_000,
    '4h': 14_400_000,
    '1d': 86_400_000,
    '1w': 604_800_000,
    '1M': 2_592_000_000,
  };
  return table[tf];
}

export function timeframeToInterval(tf: string): Timeframe {
  return (TIMEFRAMES.find((t) => t.value === tf)?.value ?? '1h') as Timeframe;
}
