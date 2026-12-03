import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { cn, formatPercent, formatPrice } from '../../lib/utils';
import { CATALOG, metaFor } from '../../lib/catalog';

export function TickerStrip() {
  const tickers = useMarketStore((state) => state.tickers);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const addRecentSymbol = useUiStore((state) => state.addRecentSymbol);
  const navigate = useNavigate();

  const strip = useMemo(() => {
    const preferred = CATALOG.filter((entry) => entry.category === 'crypto').slice(0, 16);
    const extra = CATALOG.filter((entry) => entry.category !== 'crypto').slice(0, 9);
    const merged = [...preferred, ...extra]
      .map((entry) => tickers[entry.symbol] ?? fallback(entry.symbol))
      .filter(Boolean);
    return merged;
  }, [tickers]);

  if (!strip.length) return null;

  const items = [...strip, ...strip];

  const open = (symbol: string) => {
    setSelectedSymbol(symbol);
    addRecentSymbol(symbol);
    navigate('/');
  };

  return (
    <div className="group relative h-[32px] shrink-0 overflow-hidden border-b border-nova-line bg-[#090b10]">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#090b10] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#090b10] to-transparent" />
      <div className="flex w-max animate-ticker items-center gap-0 group-hover:[animation-play-state:paused]">
        {items.map((ticker, index) => {
          const meta = metaFor(ticker.symbol);
          const up = ticker.change24h >= 0;
          return (
            <button
              key={`${ticker.symbol}-${index}`}
              type="button"
              onClick={() => open(ticker.symbol)}
              className="flex h-[32px] shrink-0 items-center gap-2 border-r border-[#181d27] px-3 transition-colors hover:bg-white/[0.04]"
            >
              <span
                className="h-1 w-1 rounded-full"
                style={{
                  backgroundColor:
                    meta?.category === 'crypto' ? '#8B5CF6' : meta?.category === 'forex' ? '#22D3EE' : '#F59E0B',
                }}
              />
              <span className="mono text-[10.5px] font-medium text-nova-text">
                {ticker.symbol.replace('/USDT', '').replace('/USD', '')}
              </span>
              <span className="num text-[10.5px] text-nova-muted">{formatPrice(ticker.price)}</span>
              <span className={cn('num text-[10.5px]', up ? 'text-up' : 'text-down')}>
                {formatPercent(ticker.change24h)}
              </span>
              {ticker.source === 'simulated' && (
                <span className="mono text-[8px] uppercase tracking-wide text-amber-500/70">sim</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function fallback(symbol: string) {
  const meta = metaFor(symbol);
  if (!meta) return null;
  return {
    symbol,
    name: meta.name,
    category: meta.category,
    price: meta.basePrice,
    change24h: 0,
    changeAbs24h: 0,
    high24h: meta.basePrice,
    low24h: meta.basePrice,
    volume24h: 0,
    quoteVolume24h: 0,
    source: meta.category === 'crypto' ? ('live' as const) : ('simulated' as const),
    marketStatus: meta.category === 'crypto' ? ('LIVE' as const) : ('SIMULATED' as const),
    updatedAt: Date.now(),
  };
}
