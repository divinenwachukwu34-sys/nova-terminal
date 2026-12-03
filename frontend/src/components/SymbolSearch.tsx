import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, TrendingUp, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useUiStore } from '../stores/uiStore';
import { useMarketStore } from '../stores/marketStore';
import { CATALOG, searchCatalog, metaFor } from '../lib/catalog';
import { categoryColor, cn, formatPercent, formatPrice } from '../lib/utils';
import { Badge } from './ui/Bits';

export function SymbolSearch() {
  const open = useUiStore((state) => state.searchOpen);
  const setOpen = useUiStore((state) => state.setSearchOpen);
  const addRecent = useUiStore((state) => state.addRecentSymbol);
  const recentSymbols = useUiStore((state) => state.recentSymbols);
  const tickers = useMarketStore((state) => state.tickers);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    if (!query.trim()) {
      const recent = recentSymbols.map((symbol) => metaFor(symbol)).filter(Boolean);
      const trending = CATALOG.filter((entry) => entry.category === 'crypto').slice(0, 8);
      const seen = new Set(recent.map((entry) => entry?.symbol));
      return [...(recent as NonNullable<(typeof recent)[number]>[]), ...trending.filter((entry) => !seen.has(entry.symbol))].slice(0, 12);
    }
    return searchCatalog(query);
  }, [query, recentSymbols]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => setIndex(0), [query]);

  const choose = (symbol: string) => {
    setSelectedSymbol(symbol);
    addRecent(symbol);
    setOpen(false);
    navigate('/');
  };

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setIndex((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setIndex((current) => Math.max(current - 1, 0));
      }
      if (event.key === 'Enter' && results[index]) choose(results[index].symbol);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, results, index]);

  const globalSearch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return CATALOG.filter((entry) => entry.name.toLowerCase().includes(q)).slice(0, 4);
  }, [query]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center p-4 pt-[10vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.16 }}
            className="panel-elevated relative z-10 w-full max-w-[560px] overflow-hidden"
          >
            <div className="flex items-center gap-2.5 border-b border-nova-line px-4">
              <Search size={16} className="text-nova-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search BTC, EUR/USD, Apple, NVIDIA…"
                className="h-12 min-w-0 flex-1 bg-transparent text-[13.5px] text-nova-text placeholder:text-[#5b667a] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
                aria-label="Close search"
              >
                <X size={15} />
              </button>
            </div>
            <div className="max-h-[52vh] overflow-y-auto p-1.5">
              {!query.trim() && (
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.14em] text-nova-muted">
                  Recent & trending
                </p>
              )}
              {results.map((entry, entryIndex) => {
                const ticker = tickers[entry.symbol];
                const active = entryIndex === index;
                return (
                  <button
                    key={entry.symbol}
                    type="button"
                    onMouseEnter={() => setIndex(entryIndex)}
                    onClick={() => choose(entry.symbol)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                      active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.035]',
                    )}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[9px] font-semibold text-white"
                      style={{ backgroundColor: `${categoryColor(entry.category)}22`, color: categoryColor(entry.category) }}
                    >
                      {entry.code.slice(0, 3)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="mono truncate text-[12px] font-medium text-nova-text">{entry.symbol}</span>
                        <Badge className="py-0 text-[8.5px]">{entry.category}</Badge>
                      </span>
                      <span className="block truncate text-[11px] text-nova-muted">{entry.name}</span>
                    </span>
                    <span className="text-right">
                      <span className="num block text-[12px] text-nova-text">{formatPrice(ticker?.price ?? entry.basePrice, entry.precision)}</span>
                      <span
                        className={cn(
                          'num block text-[10.5px]',
                          (ticker?.change24h ?? 0) >= 0 ? 'text-up' : 'text-down',
                        )}
                      >
                        {ticker ? formatPercent(ticker.change24h) : '—'}
                      </span>
                    </span>
                    <ArrowRight size={13} className={cn('shrink-0', active ? 'text-nova-text' : 'text-[#3d4757]')} />
                  </button>
                );
              })}
              {query.trim() && !results.length && (
                <div className="px-3 py-8 text-center text-[12px] text-nova-muted">
                  No instruments match “{query}”.
                </div>
              )}
              {query.trim() && results.length > 0 && globalSearch.length > 0 && (
                <p className="px-2.5 py-2 text-[10px] text-[#5d687c]">
                  {results.length} matching instrument{results.length === 1 ? '' : 's'} · press Enter to open
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 border-t border-nova-line bg-[#10131a] px-4 py-2 text-[9.5px] text-[#6b7690]">
              <span className="flex items-center gap-1">
                <TrendingUp size={11} /> Crypto quotes update in real time via Binance
              </span>
              <span className="ml-auto hidden sm:inline">Forex & stocks are simulated</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
