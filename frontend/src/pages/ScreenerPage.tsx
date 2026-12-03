import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RefreshCw,
  Search,
  Star,
  StarOff,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api';
import type { ScreenerRow } from '../types';
import { useMarketStore } from '../stores/marketStore';
import { useUiStore } from '../stores/uiStore';
import { useWatchlistStore } from '../stores/watchlistStore';
import { metaFor } from '../lib/catalog';
import { cn, formatCompact, formatPercent, formatPrice } from '../lib/utils';
import { Page, PageHeader } from '../components/layout/Page';
import { Badge, ChangePill, SourceBadge, Stat } from '../components/ui/Bits';
import { Segmented } from '../components/ui/Bits';
import { Button, IconButton } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/Feedback';
import { Input } from '../components/ui/Form';

type SortKey = 'symbol' | 'price' | 'change24h' | 'quoteVolume24h' | 'rsi14' | 'maTrend';

export function ScreenerPage() {
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<'all' | 'crypto' | 'forex' | 'stock'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; direction: 1 | -1 }>({
    key: 'quoteVolume24h',
    direction: -1,
  });
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const addRecent = useUiStore((state) => state.addRecentSymbol);
  const toast = useUiStore((state) => state.toast);
  const navigate = useNavigate();
  const hasSymbol = useWatchlistStore((state) => state.hasSymbol);
  const addSymbol = useWatchlistStore((state) => state.addSymbol);
  const removeSymbol = useWatchlistStore((state) => state.removeSymbol);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const { rows: data } = await api.markets.screener();
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load screener.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), 90_000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = rows.filter((row) => {
      if (category !== 'all' && row.category !== category) return false;
      if (!q) return true;
      return (
        row.symbol.toLowerCase().includes(q) ||
        row.name.toLowerCase().includes(q)
      );
    });
    const value = (row: ScreenerRow): number | string => {
      if (sort.key === 'symbol') return row.symbol;
      if (sort.key === 'maTrend') return row.maTrend ?? '';
      return row[sort.key] ?? -Infinity;
    };
    return [...result].sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      if (typeof av === 'string' || typeof bv === 'string') {
        return String(av).localeCompare(String(bv)) * sort.direction;
      }
      return (av - bv) * sort.direction;
    });
  }, [rows, category, query, sort]);

  const stats = useMemo(() => {
    if (!rows.length) return null;
    const gainers = rows.filter((row) => row.change24h > 0).length;
    const avg = rows.reduce((sum, row) => sum + row.change24h, 0) / rows.length;
    const volume = rows.reduce((sum, row) => sum + row.quoteVolume24h, 0);
    const overbought = rows.filter((row) => (row.rsi14 ?? 0) >= 70).length;
    return { gainers, avg, volume, overbought };
  }, [rows]);

  const open = (symbol: string) => {
    setSelectedSymbol(symbol);
    addRecent(symbol);
    navigate('/');
  };

  const toggleWatch = (symbol: string) => {
    if (hasSymbol(symbol)) {
      void removeSymbol(symbol);
      toast({ title: 'Removed from watchlist', message: symbol, tone: 'info' });
    } else {
      void addSymbol(symbol);
      toast({ title: 'Added to watchlist', message: symbol, tone: 'success' });
    }
  };

  const sortButton = (key: SortKey, label: string, align: 'left' | 'right' = 'right') => (
    <button
      type="button"
      onClick={() =>
        setSort((current) =>
          current.key === key
            ? { key, direction: current.direction === 1 ? -1 : 1 }
            : { key, direction: key === 'symbol' ? 1 : -1 },
        )
      }
      className={cn(
        'inline-flex items-center gap-1 uppercase tracking-[0.12em]',
        align === 'right' && 'justify-end',
        sort.key === key ? 'text-nova-text' : 'text-nova-muted hover:text-nova-text',
      )}
    >
      {label}
      {sort.key === key ? (
        sort.direction === 1 ? (
          <ArrowUp size={10} />
        ) : (
          <ArrowDown size={10} />
        )
      ) : (
        <ArrowUpDown size={10} />
      )}
    </button>
  );

  return (
    <Page wide>
      <PageHeader
        eyebrow="Market scanner"
        title="Screener"
        description="Scan the full NOVA universe across crypto, FX and equities. Momentum metrics are derived from 1H candles. Crypto is live from Binance; FX and equities are simulated."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={loading ? 'animate-spin' : undefined} />}
            onClick={() => void load()}
          >
            Refresh
          </Button>
        }
      />

      {stats && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat
            label="Advancers"
            value={`${stats.gainers} / ${rows.length}`}
            tone="up"
            icon={<TrendingUp size={14} />}
            sub={`${((stats.gainers / Math.max(rows.length, 1)) * 100).toFixed(0)}% of universe positive`}
          />
          <Stat
            label="Average 24h"
            value={formatPercent(stats.avg)}
            tone={stats.avg >= 0 ? 'up' : 'down'}
            icon={<TrendingDown size={14} />}
            sub="Equal-weighted across instruments"
          />
          <Stat
            label="Notional volume"
            value={formatCompact(stats.volume)}
            icon={<ArrowUpDown size={14} />}
            sub="24h quote volume"
          />
          <Stat
            label="RSI ≥ 70"
            value={String(stats.overbought)}
            icon={<TrendingUp size={14} />}
            sub="Instruments flagged overbought (1H)"
          />
        </div>
      )}

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-nova-line p-2.5">
          <div className="relative min-w-[180px] flex-1 md:max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5b667a]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter symbols…"
              className="h-8 pl-8 text-[12px]"
            />
          </div>
          <Segmented
            size="sm"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All' },
              { value: 'crypto', label: 'Crypto' },
              { value: 'forex', label: 'Forex' },
              { value: 'stock', label: 'Stocks' },
            ]}
          />
          <span className="ml-auto text-[10px] text-[#5d687c]">
            {filtered.length} instruments · refreshed {rows.length ? 'just now' : '—'}
          </span>
        </div>

        {error && (
          <div className="border-b border-nova-red/20 bg-nova-red/5 px-3 py-2 text-[11.5px] text-down">{error}</div>
        )}

        {loading && rows.length === 0 ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              compact
              title="No instruments match"
              description="Try a different search or category filter."
              action={
                <Button size="xs" variant="secondary" onClick={() => { setQuery(''); setCategory('all'); }}>
                  Reset filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="max-h-[calc(100dvh-330px)] overflow-auto">
            <table className="table-shell">
              <thead>
                <tr>
                  <th>{sortButton('symbol', 'Instrument', 'left')}</th>
                  <th className="text-right">{sortButton('price', 'Price')}</th>
                  <th className="text-right">{sortButton('change24h', '24h')}</th>
                  <th className="hidden text-right md:table-cell">24h range</th>
                  <th className="hidden text-right lg:table-cell">{sortButton('quoteVolume24h', 'Volume')}</th>
                  <th className="text-right">{sortButton('rsi14', 'RSI')}</th>
                  <th className="hidden text-right xl:table-cell">{sortButton('maTrend', 'MA trend')}</th>
                  <th className="hidden lg:table-cell">Source</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const meta = metaFor(row.symbol);
                  const watched = hasSymbol(row.symbol);
                  return (
                    <tr key={row.symbol} className="cursor-pointer" onClick={() => open(row.symbol)}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="mono text-[11.5px] font-medium text-nova-text">{row.symbol}</span>
                          <Badge className="hidden py-0 text-[8px] sm:inline-flex">{row.category}</Badge>
                        </div>
                        <span className="block truncate text-[9.5px] text-nova-muted">{row.name}</span>
                      </td>
                      <td className="num text-right text-[11.5px] text-nova-text">
                        {formatPrice(row.price, meta?.precision)}
                      </td>
                      <td className="text-right">
                        <ChangePill value={row.change24h} className="justify-end text-[11px]" />
                      </td>
                      <td className="hidden text-right md:table-cell">
                        <span className="num text-[10px] text-nova-muted">
                          {formatPrice(row.low24h, meta?.precision)} – {formatPrice(row.high24h, meta?.precision)}
                        </span>
                      </td>
                      <td className="num hidden text-right text-[11px] text-nova-muted lg:table-cell">
                        {formatCompact(row.quoteVolume24h)}
                      </td>
                      <td className="text-right">
                        <span
                          className={cn(
                            'num inline-block rounded px-1.5 py-0.5 text-[10.5px]',
                            row.rsi14 === null
                              ? 'text-nova-muted'
                              : row.rsi14 >= 70
                                ? 'bg-nova-red/10 text-down'
                                : row.rsi14 <= 30
                                  ? 'bg-nova-green/10 text-up'
                                  : 'text-nova-text',
                          )}
                        >
                          {row.rsi14 === null ? '—' : row.rsi14.toFixed(1)}
                        </span>
                      </td>
                      <td className="hidden text-right xl:table-cell">
                        {row.maTrend ? (
                          <span
                            className={cn(
                              'text-[10px] font-medium capitalize',
                              row.maTrend === 'bullish' ? 'text-up' : row.maTrend === 'bearish' ? 'text-down' : 'text-nova-muted',
                            )}
                          >
                            {row.maTrend}
                          </span>
                        ) : (
                          <span className="text-[10px] text-nova-muted">—</span>
                        )}
                      </td>
                      <td className="hidden lg:table-cell">
                        <SourceBadge source={row.source as 'live'} status={row.marketStatus as 'LIVE'} compact />
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleWatch(row.symbol);
                            }}
                            className={cn(
                              'rounded p-1 transition-colors',
                              watched ? 'text-accent' : 'text-[#5d687c] hover:text-nova-text',
                            )}
                            aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
                          >
                            {watched ? <Star size={12} fill="currentColor" /> : <StarOff size={12} />}
                          </button>
                          <IconButton
                            label="Open chart"
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation();
                              open(row.symbol);
                            }}
                          >
                            <ArrowUp size={12} className="rotate-45" />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="mt-3 text-[9.5px] text-[#4f5a6d]">
        RSI(14), SMA50/200 and EMA20 computed from 1-hour candles. Crypto quotes are live; FX and equity prices are
        deterministic simulations labelled SIMULATED. Nothing here is investment advice.
      </p>
    </Page>
  );
}
