import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  GripVertical,
  Plus,
  Search,
  Star,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useWatchlistStore } from '../../stores/watchlistStore';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { useSparklines } from '../../hooks/useSparklines';
import { CATALOG, metaFor } from '../../lib/catalog';
import { cn, categoryColor, formatPercent, formatPrice } from '../../lib/utils';
import { Sparkline } from '../ui/Feedback';
import { Badge } from '../ui/Bits';
import { Modal } from '../ui/Modal';
import { Field, Input } from '../ui/Form';
import { Button } from '../ui/Button';

export function WatchlistPanel() {
  const lists = useWatchlistStore((state) => state.lists);
  const activeId = useWatchlistStore((state) => state.activeId);
  const activeList = useWatchlistStore((state) => state.activeList());
  const setActive = useWatchlistStore((state) => state.setActive);
  const addSymbol = useWatchlistStore((state) => state.addSymbol);
  const removeSymbol = useWatchlistStore((state) => state.removeSymbol);
  const createList = useWatchlistStore((state) => state.createList);
  const deleteList = useWatchlistStore((state) => state.deleteList);
  const tickers = useMarketStore((state) => state.tickers);
  const selectedSymbol = useMarketStore((state) => state.selectedSymbol);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const addRecentSymbol = useUiStore((state) => state.addRecentSymbol);
  const compact = useUiStore((state) => state.preferences.compactWatchlist);
  const [listsOpen, setListsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [listName, setListName] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState('');

  const symbols = useMemo(() => activeList?.items.map((item) => item.symbol) ?? [], [activeList]);
  const sparklines = useSparklines(symbols);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = CATALOG.filter((entry) => !symbols.includes(entry.symbol));
    if (!q) return pool.slice(0, 8);
    return pool
      .filter(
        (entry) =>
          entry.symbol.toLowerCase().includes(q) ||
          entry.name.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [query, symbols]);

  const open = (symbol: string) => {
    setSelectedSymbol(symbol);
    addRecentSymbol(symbol);
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!listName.trim()) return;
    await createList(listName.trim());
    setListName('');
    setCreateOpen(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[46px] shrink-0 items-center gap-1.5 border-b border-nova-line px-3">
        <Star size={14} className="text-accent" />
        <span className="text-[12.5px] font-semibold text-nova-text">Watchlist</span>
        <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[9.5px] text-nova-muted">
          {symbols.length}
        </span>
        <div className="relative ml-auto">
          <button
            type="button"
            onClick={() => setListsOpen((value) => !value)}
            className="flex max-w-[130px] items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-nova-muted hover:bg-white/[0.04] hover:text-nova-text"
          >
            <span className="truncate">{activeList?.name ?? 'Watchlist'}</span>
            <ChevronDown size={11} />
          </button>
          {listsOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setListsOpen(false)} />
              <div className="absolute right-0 top-[calc(100%+4px)] z-40 w-48 overflow-hidden rounded-lg border border-nova-line bg-[#151922] py-1 shadow-panel">
                {lists.map((list) => (
                  <div
                    key={list.id}
                    className="group flex items-center gap-1 px-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActive(list.id);
                        setListsOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-left text-[11.5px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
                    >
                      <span className="truncate">{list.name}</span>
                      <span className="ml-auto text-[9px] text-[#5d687c]">{list.items.length}</span>
                      {activeId === list.id && <Check size={12} className="text-accent" />}
                    </button>
                    {lists.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void deleteList(list.id)}
                        className="rounded p-1 text-[#5d687c] opacity-0 hover:bg-nova-red/10 hover:text-down group-hover:opacity-100"
                        aria-label={`Delete ${list.name}`}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                ))}
                <div className="mt-1 border-t border-nova-line p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setListsOpen(false);
                      setCreateOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
                  >
                    <Plus size={12} /> New watchlist
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="rounded-md p-1 text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
          aria-label="Add symbol"
        >
          <Plus size={14} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {symbols.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Star size={20} className="text-[#3d4757]" />
            <p className="text-[12px] text-nova-muted">This watchlist is empty.</p>
            <Button size="xs" variant="secondary" icon={<Plus size={12} />} onClick={() => setAddOpen(true)}>
              Add symbol
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-[#1a1f2b]">
            {symbols.map((symbol) => {
              const meta = metaFor(symbol);
              const ticker = tickers[symbol];
              const spark = sparklines[symbol]?.closes ?? [];
              const change = ticker?.change24h ?? 0;
              return (
                <div
                  key={symbol}
                  className={cn(
                    'group relative flex cursor-pointer items-center gap-2 px-3 transition-colors hover:bg-white/[0.025]',
                    compact ? 'py-1.5' : 'py-2.5',
                    selectedSymbol === symbol && 'bg-nova-violet/[0.06]',
                  )}
                  onClick={() => open(symbol)}
                >
                  {selectedSymbol === symbol && (
                    <span className="absolute inset-y-0 left-0 w-[2px] bg-[color:var(--nova-accent)]" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: categoryColor(meta?.category ?? 'crypto') }}
                      />
                      <span className="mono truncate text-[11.5px] font-medium text-nova-text">
                        {meta?.code ?? symbol}
                      </span>
                      {ticker?.marketStatus === 'MARKET CLOSED' && (
                        <span className="text-[8px] uppercase tracking-wide text-[#5d687c]">closed</span>
                      )}
                    </span>
                    {!compact && (
                      <span className="mt-0.5 block truncate text-[10px] text-nova-muted">
                        {meta?.name ?? symbol}
                      </span>
                    )}
                  </span>
                  {!compact && (
                    <span className="hidden shrink-0 xl:block">
                      <Sparkline
                        data={spark}
                        width={58}
                        height={22}
                        positive={change >= 0}
                        fill={false}
                        strokeWidth={1.2}
                      />
                    </span>
                  )}
                  <span className="w-[72px] shrink-0 text-right">
                    <span className="num block text-[11.5px] text-nova-text">
                      {formatPrice(ticker?.price ?? meta?.basePrice, meta?.precision)}
                    </span>
                    <span
                      className={cn(
                        'num block text-[10px]',
                        change > 0 ? 'text-up' : change < 0 ? 'text-down' : 'text-nova-muted',
                      )}
                    >
                      {formatPercent(change)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void removeSymbol(symbol);
                    }}
                    className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded p-1 text-[#5d687c] hover:bg-nova-red/10 hover:text-down group-hover:block"
                    aria-label={`Remove ${symbol}`}
                  >
                    <X size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-nova-line px-3 py-1.5 text-[9.5px] text-[#5d687c]">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-nova-violet" /> Crypto · live
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> FX/Stocks · simulated
        </span>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New watchlist"
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" onClick={create} disabled={!listName.trim()}>
              Create
            </Button>
          </>
        }
      >
        <form onSubmit={create}>
          <Field label="Watchlist name">
            <Input
              autoFocus
              value={listName}
              onChange={(event) => setListName(event.target.value)}
              placeholder="Macro ideas"
            />
          </Field>
        </form>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add to watchlist" size="sm">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5b667a]" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search instruments…"
            className="pl-9"
          />
        </div>
        <div className="mt-2 max-h-[300px] overflow-y-auto">
          {suggestions.map((entry) => (
            <button
              key={entry.symbol}
              type="button"
              onClick={() => {
                void addSymbol(entry.symbol);
                setQuery('');
                setAddOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-white/[0.04]"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded text-[8px] font-semibold"
                style={{ backgroundColor: `${categoryColor(entry.category)}18`, color: categoryColor(entry.category) }}
              >
                {entry.code.slice(0, 3)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="mono block truncate text-[11.5px] text-nova-text">{entry.symbol}</span>
                <span className="block truncate text-[10px] text-nova-muted">{entry.name}</span>
              </span>
              <Badge className="py-0 text-[8px]">{entry.category}</Badge>
              <Plus size={13} className="text-nova-muted" />
            </button>
          ))}
          {suggestions.length === 0 && (
            <p className="px-2 py-6 text-center text-[11.5px] text-nova-muted">No matches.</p>
          )}
        </div>
      </Modal>
    </div>
  );
}

export function WatchlistSummary() {
  const lists = useWatchlistStore(useShallow((state) => state.lists));
  const total = lists.reduce((sum, list) => sum + list.items.length, 0);
  return (
    <div className="flex items-center gap-2 text-[10px] text-nova-muted">
      <GripVertical size={11} /> {lists.length} lists · {total} instruments
      <TrendingUp size={11} className="text-up" />
    </div>
  );
}
