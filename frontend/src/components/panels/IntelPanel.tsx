import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ExternalLink,
  Flame,
  Gauge,
  Globe2,
  Newspaper,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../services/api';
import type { EconomicEvent, MarketOverview, NewsArticle } from '../../types';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { cn, formatCompactCurrency, formatPercent, formatPrice, relativeTime } from '../../lib/utils';
import { Badge, ChangePill, Stat } from '../ui/Bits';
import { EmptyState, Skeleton } from '../ui/Feedback';
import { IconButton } from '../ui/Button';

type Tab = 'overview' | 'news' | 'calendar';

const IMPACT_TONE: Record<string, string> = {
  high: 'bg-nova-red/15 text-nova-red border-nova-red/25',
  medium: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  low: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
};

export function IntelPanel() {
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const tickers = useMarketStore((state) => state.tickers);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const addRecent = useUiStore((state) => state.addRecentSymbol);

  const load = async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      api.markets.overview(),
      api.markets.news(),
      api.markets.calendar(),
    ]);
    if (results[0].status === 'fulfilled') setOverview(results[0].value);
    if (results[1].status === 'fulfilled') setNews(results[1].value.articles);
    if (results[2].status === 'fulfilled') setEvents(results[2].value.events);
    if (results.every((result) => result.status === 'rejected')) {
      setError('Intel feeds are temporarily unreachable.');
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 120_000);
    return () => window.clearInterval(timer);
  }, []);

  const openSymbol = (symbol: string) => {
    setSelectedSymbol(symbol);
    addRecent(symbol);
    navigate('/');
  };

  const sentiment = overview?.sentiment.value ?? null;
  const sentimentColor =
    sentiment === null
      ? '#64748b'
      : sentiment >= 75
        ? '#22C55E'
        : sentiment >= 55
          ? '#84CC16'
          : sentiment >= 45
            ? '#F59E0B'
            : sentiment >= 25
              ? '#FB923C'
              : '#F43F5E';

  const upcoming = events
    .filter((event) => new Date(event.date).getTime() > Date.now() - 3_600_000)
    .slice(0, 7);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[46px] shrink-0 items-center gap-1 border-b border-nova-line px-2.5">
        {(
          [
            { id: 'overview', label: 'Intel', icon: Gauge },
            { id: 'news', label: 'News', icon: Newspaper },
            { id: 'calendar', label: 'Calendar', icon: CalendarDays },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors',
                tab === item.id
                  ? 'bg-white/[0.06] text-nova-text'
                  : 'text-nova-muted hover:text-nova-text',
              )}
            >
              <Icon size={12} /> {item.label}
            </button>
          );
        })}
        <IconButton label="Refresh intel" size="sm" className="ml-auto" onClick={() => void load()}>
          <RefreshCw size={12} className={loading ? 'animate-spin' : undefined} />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && (
          <div className="m-3 rounded-lg border border-nova-red/25 bg-nova-red/8 px-3 py-2 text-[11px] text-nova-red">
            {error}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-3 p-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2.5">
                <p className="label">Global cap</p>
                <p className="num mt-1 text-[14px] font-semibold text-nova-text">
                  {loading && !overview ? '—' : formatCompactCurrency(overview?.global.totalMarketCap)}
                </p>
                <p className="mt-0.5 text-[9.5px] text-nova-muted">
                  <ChangePill value={overview?.global.marketCapChange24h} digits={2} className="text-[9.5px]" />
                  <span className="ml-1">24h</span>
                </p>
              </div>
              <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2.5">
                <p className="label">24h volume</p>
                <p className="num mt-1 text-[14px] font-semibold text-nova-text">
                  {loading && !overview ? '—' : formatCompactCurrency(overview?.global.totalVolume)}
                </p>
                <p className="mt-0.5 text-[9.5px] text-nova-muted">CoinGecko aggregate</p>
              </div>
              <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2.5">
                <p className="label">BTC dominance</p>
                <p className="num mt-1 text-[14px] font-semibold text-nova-text">
                  {overview?.global.btcDominance != null ? `${overview.global.btcDominance.toFixed(1)}%` : '—'}
                </p>
                <p className="mt-0.5 text-[9.5px] text-nova-muted">
                  ETH {overview?.global.ethDominance != null ? `${overview.global.ethDominance.toFixed(1)}%` : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2.5">
                <p className="label">Fear & Greed</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="num text-[14px] font-semibold" style={{ color: sentimentColor }}>
                    {sentiment ?? '—'}
                  </span>
                  <span className="text-[9.5px] text-nova-muted">{overview?.sentiment.label ?? 'n/a'}</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#232a37]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${sentiment ?? 0}%`, backgroundColor: sentimentColor }}
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label flex items-center gap-1">
                  <Flame size={10} className="text-amber-400" /> Trending
                </span>
                <span className="text-[9px] text-[#5d687c]">CoinGecko</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(overview?.trending ?? []).slice(0, 8).map((ticker) => (
                  <button
                    key={ticker.symbol}
                    type="button"
                    onClick={() => openSymbol(ticker.symbol)}
                    className="chip hover:border-[#354054] hover:text-nova-text"
                  >
                    {ticker.symbol.replace('/USDT', '')}
                    <span className={cn('num', ticker.change24h >= 0 ? 'text-up' : 'text-down')}>
                      {formatPercent(ticker.change24h, 1)}
                    </span>
                  </button>
                ))}
                {!overview?.trending?.length && <span className="text-[10.5px] text-[#5d687c]">Awaiting feed…</span>}
              </div>
            </div>

            <div className="grid gap-2">
              <MoverList
                title="Top gainers"
                icon={<TrendingUp size={11} className="text-up" />}
                tickers={overview?.gainers ?? []}
                onSelect={openSymbol}
              />
              <MoverList
                title="Top losers"
                icon={<TrendingDown size={11} className="text-down" />}
                tickers={overview?.losers ?? []}
                onSelect={openSymbol}
              />
            </div>

            <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2.5">
              <div className="mb-1 flex items-center justify-between">
                <span className="label">Watchlist heat</span>
                <span className="text-[9px] text-[#5d687c]">24h</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {Object.values(tickers)
                  .slice(0, 9)
                  .map((ticker) => (
                    <button
                      key={ticker.symbol}
                      type="button"
                      onClick={() => openSymbol(ticker.symbol)}
                      className="rounded-md px-1.5 py-1.5 text-left transition-transform hover:scale-[1.03]"
                      style={{
                        backgroundColor:
                          ticker.change24h >= 0
                            ? `rgba(34,197,94,${Math.min(0.08 + Math.abs(ticker.change24h) / 40, 0.35)})`
                            : `rgba(244,63,94,${Math.min(0.08 + Math.abs(ticker.change24h) / 40, 0.35)})`,
                      }}
                    >
                      <p className="mono truncate text-[9px] text-nova-text">{ticker.symbol.replace('/USDT', '')}</p>
                      <p className={cn('num text-[9.5px]', ticker.change24h >= 0 ? 'text-up' : 'text-down')}>
                        {formatPercent(ticker.change24h, 1)}
                      </p>
                    </button>
                  ))}
              </div>
            </div>

            {loading && !overview && (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            )}

            <p className="text-[9px] leading-relaxed text-[#4f5a6d]">
              Global metrics: CoinGecko · Sentiment: alternative.me. Crypto prices stream live from Binance; FX and
              equities are deterministic simulations for demo only.
            </p>
          </div>
        )}

        {tab === 'news' && (
          <div className="divide-y divide-[#1a1f2b]">
            {news.slice(0, 14).map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="group block px-3 py-2.5 transition-colors hover:bg-white/[0.025]"
              >
                <div className="mb-1 flex items-center gap-1.5">
                  <span className="text-[9px] font-medium uppercase tracking-wide text-accent">{article.source}</span>
                  <span className="text-[9px] text-[#5d687c]">· {relativeTime(article.publishedAt)}</span>
                  <ExternalLink size={9} className="ml-auto text-[#3d4757] group-hover:text-nova-muted" />
                </div>
                <p className="text-[11.5px] font-medium leading-snug text-nova-text group-hover:text-white">
                  {article.title}
                </p>
                {article.summary && (
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-nova-muted">{article.summary}</p>
                )}
              </a>
            ))}
            {!loading && news.length === 0 && (
              <div className="p-3">
                <EmptyState compact icon={<Newspaper size={16} />} title="No headlines yet" description="News feeds refresh every few minutes." />
              </div>
            )}
            {loading && news.length === 0 && (
              <div className="space-y-2 p-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-14 w-full" />
                ))}
              </div>
            )}
            {news.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/news')}
                className="flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-[10.5px] font-medium text-accent hover:bg-white/[0.03]"
              >
                Open news desk <ArrowRight size={11} />
              </button>
            )}
          </div>
        )}

        {tab === 'calendar' && (
          <div className="divide-y divide-[#1a1f2b]">
            {upcoming.map((event) => (
              <div key={event.id} className="flex items-start gap-2.5 px-3 py-2.5">
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[8px] font-bold uppercase',
                    IMPACT_TONE[event.impact],
                  )}
                >
                  {event.impact[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium leading-snug text-nova-text">{event.title}</p>
                  <p className="mt-0.5 text-[9.5px] text-nova-muted">
                    {event.currency} · {new Date(event.date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {(event.forecast || event.previous) && (
                    <p className="mt-0.5 text-[9px] text-[#5d687c]">
                      Forecast {event.forecast ?? '—'} · Previous {event.previous ?? '—'}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {!loading && upcoming.length === 0 && (
              <div className="p-3">
                <EmptyState compact icon={<CalendarDays size={16} />} title="No upcoming events" description="The calendar is fetched weekly from ForexFactory." />
              </div>
            )}
            {upcoming.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/calendar')}
                className="flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-[10.5px] font-medium text-accent hover:bg-white/[0.03]"
              >
                Full economic calendar <ArrowRight size={11} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MoverList({
  title,
  icon,
  tickers,
  onSelect,
}: {
  title: string;
  icon: React.ReactNode;
  tickers: MarketOverview['gainers'];
  onSelect: (symbol: string) => void;
}) {
  return (
    <div className="rounded-lg border border-nova-line bg-white/[0.02] p-2">
      <div className="mb-1 flex items-center gap-1.5 px-0.5">
        {icon}
        <span className="label">{title}</span>
      </div>
      <div className="space-y-0.5">
        {tickers.slice(0, 4).map((ticker) => (
          <button
            key={ticker.symbol}
            type="button"
            onClick={() => onSelect(ticker.symbol)}
            className="flex w-full items-center gap-2 rounded px-1 py-1 text-left hover:bg-white/[0.04]"
          >
            <span className="mono flex-1 truncate text-[10px] text-nova-text">
              {ticker.symbol.replace('/USDT', '')}
            </span>
            <span className="num text-[10px] text-nova-muted">{formatPrice(ticker.price)}</span>
            <span className={cn('num w-[52px] text-right text-[10px]', ticker.change24h >= 0 ? 'text-up' : 'text-down')}>
              {formatPercent(ticker.change24h)}
            </span>
          </button>
        ))}
        {tickers.length === 0 && <p className="px-1 py-2 text-[10px] text-[#5d687c]">No data yet.</p>}
      </div>
    </div>
  );
}
