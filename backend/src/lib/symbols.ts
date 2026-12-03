import type { SymbolMeta } from '../types';

type MetaInput = Omit<SymbolMeta, 'base' | 'quote' | 'code' | 'name' | 'pricePrecision' | 'qtyPrecision'>;

function crypto(
  symbol: string,
  name: string,
  binanceSymbol: string,
  basePrice: number,
  volatility: number,
  liquidity: number,
  pricePrecision: number,
  qtyPrecision = 4,
): SymbolMeta {
  const [base, quote] = symbol.split('/');
  return {
    symbol,
    code: base,
    name,
    category: 'crypto',
    base,
    quote,
    binanceSymbol,
    basePrice,
    volatility,
    liquidity,
    pricePrecision,
    qtyPrecision,
  };
}

function forex(symbol: string, name: string, basePrice: number, volatility: number, pricePrecision: number): SymbolMeta {
  const [base, quote] = symbol.split('/');
  return {
    symbol,
    code: base + quote,
    name,
    category: 'forex',
    base,
    quote,
    basePrice,
    volatility,
    liquidity: 9_000_000_000,
    pricePrecision,
    qtyPrecision: 2,
  };
}

function stock(symbol: string, name: string, basePrice: number, volatility: number): SymbolMeta {
  return {
    symbol,
    code: symbol,
    name,
    category: 'stock',
    base: symbol,
    quote: 'USD',
    basePrice,
    volatility,
    liquidity: 4_500_000_000,
    pricePrecision: 2,
    qtyPrecision: 2,
  };
}

export const CRYPTO_SYMBOLS: SymbolMeta[] = [
  crypto('BTC/USDT', 'Bitcoin', 'BTCUSDT', 92000, 0.07, 28_000_000_000, 2, 5),
  crypto('ETH/USDT', 'Ethereum', 'ETHUSDT', 3150, 0.085, 14_000_000_000, 2, 4),
  crypto('SOL/USDT', 'Solana', 'SOLUSDT', 152, 0.11, 4_200_000_000, 3, 3),
  crypto('BNB/USDT', 'BNB', 'BNBUSDT', 610, 0.06, 1_600_000_000, 2, 3),
  crypto('XRP/USDT', 'XRP', 'XRPUSDT', 1.42, 0.1, 3_100_000_000, 4, 1),
  crypto('DOGE/USDT', 'Dogecoin', 'DOGEUSDT', 0.21, 0.13, 2_300_000_000, 5, 1),
  crypto('ADA/USDT', 'Cardano', 'ADAUSDT', 0.56, 0.1, 680_000_000, 4, 1),
  crypto('AVAX/USDT', 'Avalanche', 'AVAXUSDT', 26.4, 0.11, 320_000_000, 3, 3),
  crypto('LINK/USDT', 'Chainlink', 'LINKUSDT', 17.8, 0.1, 410_000_000, 3, 3),
  crypto('DOT/USDT', 'Polkadot', 'DOTUSDT', 4.9, 0.1, 190_000_000, 3, 2),
  crypto('LTC/USDT', 'Litecoin', 'LTCUSDT', 98, 0.08, 260_000_000, 2, 3),
  crypto('TRX/USDT', 'TRON', 'TRXUSDT', 0.19, 0.06, 380_000_000, 5, 1),
  crypto('TON/USDT', 'Toncoin', 'TONUSDT', 4.2, 0.11, 140_000_000, 3, 2),
  crypto('SUI/USDT', 'Sui', 'SUIUSDT', 2.1, 0.13, 340_000_000, 4, 2),
  crypto('APT/USDT', 'Aptos', 'APTUSDT', 7.4, 0.12, 130_000_000, 3, 2),
  crypto('ARB/USDT', 'Arbitrum', 'ARBUSDT', 0.62, 0.12, 110_000_000, 4, 2),
  crypto('OP/USDT', 'Optimism', 'OPUSDT', 1.25, 0.12, 95_000_000, 4, 2),
  crypto('NEAR/USDT', 'NEAR Protocol', 'NEARUSDT', 3.9, 0.12, 160_000_000, 3, 2),
  crypto('INJ/USDT', 'Injective', 'INJUSDT', 18.4, 0.13, 90_000_000, 3, 2),
  crypto('PEPE/USDT', 'Pepe', 'PEPEUSDT', 0.000011, 0.16, 250_000_000, 8, 0),
];

export const FOREX_SYMBOLS: SymbolMeta[] = [
  forex('EUR/USD', 'Euro / US Dollar', 1.0865, 0.009, 5),
  forex('GBP/USD', 'British Pound / US Dollar', 1.2715, 0.0095, 5),
  forex('USD/JPY', 'US Dollar / Japanese Yen', 151.45, 0.009, 3),
  forex('USD/CHF', 'US Dollar / Swiss Franc', 0.8845, 0.008, 5),
  forex('AUD/USD', 'Australian Dollar / US Dollar', 0.6625, 0.01, 5),
  forex('USD/CAD', 'US Dollar / Canadian Dollar', 1.3655, 0.007, 5),
  forex('EUR/GBP', 'Euro / British Pound', 0.8545, 0.006, 5),
  forex('XAU/USD', 'Gold Spot', 2685.5, 0.011, 2),
];

export const STOCK_SYMBOLS: SymbolMeta[] = [
  stock('AAPL', 'Apple Inc.', 228.4, 0.028),
  stock('TSLA', 'Tesla Inc.', 352.6, 0.055),
  stock('NVDA', 'NVIDIA Corp.', 178.2, 0.045),
  stock('MSFT', 'Microsoft Corp.', 472.3, 0.025),
  stock('AMZN', 'Amazon.com Inc.', 218.8, 0.032),
  stock('META', 'Meta Platforms Inc.', 608.4, 0.038),
  stock('GOOGL', 'Alphabet Inc.', 196.7, 0.03),
];

export const SYMBOLS: SymbolMeta[] = [...CRYPTO_SYMBOLS, ...FOREX_SYMBOLS, ...STOCK_SYMBOLS];

export const SYMBOL_MAP = new Map<string, SymbolMeta>(SYMBOLS.map((s) => [s.symbol, s]));

export const BINANCE_TO_SYMBOL = new Map<string, SymbolMeta>(
  SYMBOLS.filter((s) => s.binanceSymbol).map((s) => [s.binanceSymbol as string, s]),
);

export function getMeta(symbol: string): SymbolMeta | undefined {
  return SYMBOL_MAP.get(symbol.toUpperCase());
}

export const INTERVALS = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w', '1M'] as const;
export type Interval = (typeof INTERVALS)[number];

export const INTERVAL_MS: Record<Interval, number> = {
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

export function isInterval(value: string): value is Interval {
  return (INTERVALS as readonly string[]).includes(value);
}

export function isCategory(value: string): value is SymbolMeta['category'] {
  return value === 'crypto' || value === 'forex' || value === 'stock';
}
