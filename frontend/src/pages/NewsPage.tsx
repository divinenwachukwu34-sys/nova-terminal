import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Filter, Newspaper, RefreshCw, Rss, Search } from 'lucide-react';
import { api } from '../services/api';
import type { NewsArticle } from '../types';
import { useMarketStore } from '../stores/marketStore';
import { useNavigate } from 'react-router-dom';
import { cn, relativeTime } from '../lib/utils';
import { Page, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Bits';
import { EmptyState, Skeleton } from '../components/ui/Feedback';
import { Input } from '../components/ui/Form';

const CATEGORIES = [
  { id: 'all', label: 'All wires' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'forex', label: 'Forex' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'markets', label: 'Markets' },
] as const;

const SOURCE_COLORS: Record<string, string> = {
  CoinDesk: '#8B5CF6',
  Cointelegraph: '#F59E0B',
  'Yahoo Finance': '#22D3EE',
  FXStreet: '#22C55E',
};

export function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const tickers = useMarketStore((state) => state.tickers);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.markets.news(category === 'all' ? undefined : category);
      setArticles(response.articles);
      setUpdatedAt(response.updatedAt);
      if (!response.available) setError('News feeds are temporarily unavailable. Try refreshing.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load news.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 180_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (article) =>
        article.title.toLowerCase().includes(q) ||
        article.summary?.toLowerCase().includes(q) ||
        article.source.toLowerCase().includes(q),
    );
  }, [articles, query]);

  const [featured, ...rest] = filtered;

  return (
    <Page>
      <PageHeader
        eyebrow="News desk"
        title="Market news"
        description="Headlines aggregated from CoinDesk, Cointelegraph, Yahoo Finance and FXStreet public RSS feeds. Links open the original publisher."
        actions={
          <>
            {updatedAt && <span className="text-[10px] text-[#5d687c]">Updated {relativeTime(updatedAt)}</span>}
            <Button
              size="sm"
              variant="secondary"
              icon={<RefreshCw size={13} className={loading ? 'animate-spin' : undefined} />}
              onClick={() => void load()}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-nova-line bg-[#0f1219] p-0.5">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              className={cn(
                'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                category === item.id ? 'bg-nova-panel text-nova-text' : 'text-nova-muted hover:text-nova-text',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[180px] flex-1 md:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5b667a]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search headlines…"
            className="h-8 pl-8 text-[12px]"
          />
        </div>
        <span className="ml-auto text-[10px] text-[#5d687c]">{filtered.length} stories</span>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-nova-red/25 bg-nova-red/8 px-3 py-2 text-[11.5px] text-down">
          {error}
        </div>
      )}

      {loading && articles.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-40 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Newspaper size={18} />}
          title="No stories in this filter"
          description="Try another category, clear the search, or refresh the feeds."
          action={
            <Button size="xs" variant="secondary" icon={<Rss size={12} />} onClick={() => void load()}>
              Refresh feeds
            </Button>
          }
        />
      ) : (
        <>
          {featured && (
            <a
              href={featured.url}
              target="_blank"
              rel="noreferrer"
              className="panel-elevated group mb-3 block overflow-hidden p-5 transition-colors hover:border-[#354054]"
            >
              <div className="mb-2 flex items-center gap-2">
                <Badge tone="accent">{featured.category}</Badge>
                <span className="text-[10px] font-medium" style={{ color: SOURCE_COLORS[featured.source] ?? '#94A3B8' }}>
                  {featured.source}
                </span>
                <span className="text-[10px] text-[#5d687c]">· {relativeTime(featured.publishedAt)}</span>
                <ExternalLink size={11} className="ml-auto text-[#4f5a6d] group-hover:text-nova-text" />
              </div>
              <h2 className="max-w-4xl text-balance text-[19px] font-semibold leading-snug text-nova-text group-hover:text-white md:text-[22px]">
                {featured.title}
              </h2>
              {featured.summary && (
                <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-nova-muted">{featured.summary}</p>
              )}
              {featured.symbols.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {featured.symbols.map((symbol) => (
                    <span key={symbol} className="chip">
                      {tickers[symbol] ? `${symbol} · ${tickers[symbol].change24h >= 0 ? '+' : ''}${tickers[symbol].change24h.toFixed(1)}%` : symbol}
                    </span>
                  ))}
                </div>
              )}
            </a>
          )}

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rest.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="panel group flex flex-col p-4 transition-colors hover:border-[#354054] hover:bg-white/[0.015]"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className="text-[9.5px] font-semibold uppercase tracking-wide"
                    style={{ color: SOURCE_COLORS[article.source] ?? '#94A3B8' }}
                  >
                    {article.source}
                  </span>
                  <span className="text-[9px] text-[#5d687c]">· {relativeTime(article.publishedAt)}</span>
                  <ExternalLink size={10} className="ml-auto text-[#3d4757] group-hover:text-nova-text" />
                </div>
                <h3 className="text-[13px] font-medium leading-snug text-nova-text group-hover:text-white">
                  {article.title}
                </h3>
                {article.summary && (
                  <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-nova-muted">{article.summary}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-1 pt-3">
                  <Badge className="py-0 text-[8px]">{article.category}</Badge>
                  {article.symbols.slice(0, 3).map((symbol) => (
                    <button
                      key={symbol}
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        setSelectedSymbol(symbol);
                        navigate('/');
                      }}
                      className="chip py-0 text-[9px] hover:text-nova-text"
                    >
                      {symbol}
                    </button>
                  ))}
                </div>
              </a>
            ))}
          </div>
        </>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 text-[9.5px] text-[#4f5a6d]">
        <Filter size={10} />
        RSS aggregation is refreshed every 3 minutes. NOVA does not rewrite headlines; summaries are publisher
        excerpts.
      </div>
    </Page>
  );
}
