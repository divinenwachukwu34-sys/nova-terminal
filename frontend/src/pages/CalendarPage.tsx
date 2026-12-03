import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Filter, RefreshCw, Search } from 'lucide-react';
import { api } from '../services/api';
import type { EconomicEvent } from '../types';
import { cn, formatDate } from '../lib/utils';
import { Page, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Bits';
import { EmptyState, Skeleton } from '../components/ui/Feedback';
import { Input } from '../components/ui/Form';

const IMPACT_STYLE: Record<string, string> = {
  high: 'border-nova-red/30 bg-nova-red/10 text-down',
  medium: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  low: 'border-slate-500/30 bg-slate-500/10 text-slate-400',
};

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function CalendarPage() {
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [impact, setImpact] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [query, setQuery] = useState('');
  const [showPast, setShowPast] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.markets.calendar();
      setEvents(response.events);
      if (!response.available) setError('The economic calendar feed is unavailable right now.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load calendar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return events
      .filter((event) => {
        if (impact !== 'all' && event.impact !== impact) return false;
        if (!showPast && new Date(event.date).getTime() < todayStart.getTime()) return false;
        if (q) {
          return (
            event.title.toLowerCase().includes(q) ||
            event.currency.toLowerCase().includes(q) ||
            event.country.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [events, impact, query, showPast]);

  const grouped = useMemo(() => {
    const map = new Map<string, EconomicEvent[]>();
    for (const event of filtered) {
      const key = dayKey(event.date);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  const counts = useMemo(
    () => ({
      high: events.filter((event) => event.impact === 'high').length,
      medium: events.filter((event) => event.impact === 'medium').length,
      low: events.filter((event) => event.impact === 'low').length,
    }),
    [events],
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Macro calendar"
        title="Economic calendar"
        description="Scheduled macro releases from the ForexFactory weekly calendar. All times shown in your local timezone."
        actions={
          <>
            <div className="hidden items-center gap-3 text-[10px] text-nova-muted md:flex">
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-nova-red" /> {counts.high} high</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> {counts.medium} med</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-slate-500" /> {counts.low} low</span>
            </div>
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
        <div className="flex items-center gap-1 rounded-lg border border-nova-line bg-[#0f1219] p-0.5">
          {(['all', 'high', 'medium', 'low'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setImpact(option)}
              className={cn(
                'h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors',
                impact === option ? 'bg-nova-panel text-nova-text' : 'text-nova-muted hover:text-nova-text',
              )}
            >
              {option === 'all' ? 'All impact' : `${option} impact`}
            </button>
          ))}
        </div>
        <div className="relative min-w-[180px] flex-1 md:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5b667a]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter events or currencies…"
            className="h-8 pl-8 text-[12px]"
          />
        </div>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-[10.5px] text-nova-muted">
          <input
            type="checkbox"
            checked={showPast}
            onChange={(event) => setShowPast(event.target.checked)}
            className="accent-[color:var(--nova-accent)]"
          />
          Show past events
        </label>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-nova-red/25 bg-nova-red/8 px-3 py-2 text-[11.5px] text-down">
          {error}
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={18} />}
          title="No scheduled events"
          description="The feed may be between releases or filtered out. Clear filters or refresh."
          action={
            <Button size="xs" variant="secondary" onClick={() => { setImpact('all'); setQuery(''); setShowPast(true); }}>
              Show everything
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(([key, list]) => {
            const date = new Date(list[0].date);
            const isToday = key === dayKey(new Date().toISOString());
            return (
              <div key={key} className="panel overflow-hidden">
                <div className="flex items-center gap-2 border-b border-nova-line bg-white/[0.015] px-3.5 py-2">
                  <CalendarDays size={13} className="text-accent" />
                  <span className="text-[12px] font-semibold text-nova-text">
                    {formatDate(date)}
                  </span>
                  {isToday && <Badge tone="accent">Today</Badge>}
                  <span className="ml-auto text-[9.5px] text-[#5d687c]">{list.length} events</span>
                </div>
                <table className="table-shell">
                  <thead>
                    <tr>
                      <th className="w-[80px]">Time</th>
                      <th className="w-[70px]">Impact</th>
                      <th>Event</th>
                      <th className="hidden w-[90px] text-right sm:table-cell">Actual</th>
                      <th className="hidden w-[90px] text-right sm:table-cell">Forecast</th>
                      <th className="hidden w-[90px] text-right md:table-cell">Previous</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((event) => (
                      <tr key={event.id}>
                        <td className="num text-[10.5px] text-nova-muted">
                          {new Date(event.date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </td>
                        <td>
                          <span
                            className={cn(
                              'inline-flex items-center rounded border px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide',
                              IMPACT_STYLE[event.impact],
                            )}
                          >
                            {event.impact}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="mono rounded bg-white/[0.04] px-1 py-0.5 text-[9px] text-nova-muted">
                              {event.currency}
                            </span>
                            <span className="text-[11.5px] text-nova-text">{event.title}</span>
                          </div>
                          <span className="mt-0.5 block text-[9px] text-[#5d687c]">
                            {event.country}
                            {event.category ? ` · ${event.category}` : ''}
                          </span>
                        </td>
                        <td className="num hidden text-right text-[11px] text-nova-text sm:table-cell">
                          {event.actual ?? '—'}
                        </td>
                        <td className="num hidden text-right text-[11px] text-nova-muted sm:table-cell">
                          {event.forecast ?? '—'}
                        </td>
                        <td className="num hidden text-right text-[11px] text-nova-muted md:table-cell">
                          {event.previous ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 text-[9.5px] text-[#4f5a6d]">
        <Clock size={10} /> Times are local. <Filter size={10} /> Source: ForexFactory weekly calendar feed. High-impact
        events can increase volatility across all instruments.
      </div>
    </Page>
  );
}
