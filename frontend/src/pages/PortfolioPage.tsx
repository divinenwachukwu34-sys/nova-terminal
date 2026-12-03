import { useEffect, useMemo, useState } from 'react';
import { Download, History, ListOrdered, RotateCcw, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { usePaperStore } from '../stores/paperStore';
import { useUiStore } from '../stores/uiStore';
import { downloadBlob, formatCurrency, formatDateTime, cn } from '../lib/utils';
import { Page, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Badge, Stat } from '../components/ui/Bits';
import { EmptyState } from '../components/ui/Feedback';
import { Modal } from '../components/ui/Modal';
import { OrdersTable, PositionsTable, TradeHistoryTable } from '../components/panels/Positions';

type Tab = 'positions' | 'orders' | 'history';

function EquityCurve({ points }: { points: { t: number; v: number }[] }) {
  const width = 720;
  const height = 180;
  if (points.length < 2) {
    return (
      <div className="flex h-[180px] items-center justify-center text-[11px] text-nova-muted">
        Equity history builds as the paper engine marks positions to market.
      </div>
    );
  }
  const values = points.map((point) => point.v);
  const min = Math.min(...values, 100_000);
  const max = Math.max(...values, 100_000);
  const range = max - min || 1;
  const path = points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = 12 + (1 - (point.v - min) / range) * (height - 24);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const area = `${path} L${width},${height} L0,${height} Z`;
  const positive = values[values.length - 1] >= values[0];
  const color = positive ? '#22C55E' : '#F43F5E';
  const baselineY = 12 + (1 - (100_000 - min) / range) * (height - 24);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[180px] w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1="0"
            y1={height * fraction}
            x2={width}
            y2={height * fraction}
            stroke="rgba(255,255,255,0.035)"
            strokeWidth="1"
          />
        ))}
        <line
          x1="0"
          y1={baselineY}
          x2={width}
          y2={baselineY}
          stroke="rgba(148,163,184,0.3)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <path d={area} fill="url(#equity-fill)" />
        <path d={path} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute right-2 top-1 flex flex-col items-end gap-0.5 text-[9px] text-nova-muted">
        <span className="num">${max.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
        <span className="num text-[#4f5a6d]">${min.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
      </div>
      <div className="absolute bottom-1 left-2 rounded border border-nova-line bg-[#0f1219]/80 px-1.5 py-0.5 text-[9px] text-nova-muted backdrop-blur">
        Start {formatCurrency(points[0].v, 0)} → now {formatCurrency(points[points.length - 1].v, 0)}
      </div>
    </div>
  );
}

export function PortfolioPage() {
  const user = useAuthStore((state) => state.user);
  const snapshot = usePaperStore((state) => state.snapshot);
  const load = usePaperStore((state) => state.load);
  const sync = usePaperStore((state) => state.sync);
  const reset = usePaperStore((state) => state.reset);
  const setAuthOpen = useUiStore((state) => state.setAuthOpen);
  const toast = useUiStore((state) => state.toast);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('positions');
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user && !snapshot) void load();
  }, [user, snapshot, load]);

  const metrics = useMemo(() => {
    const trades = snapshot?.trades ?? [];
    const wins = trades.filter((trade) => trade.pnl > 0);
    const losses = trades.filter((trade) => trade.pnl < 0);
    const winRate = trades.length ? (wins.length / trades.length) * 100 : null;
    const best = trades.reduce((max, trade) => (trade.pnl > max ? trade.pnl : max), 0);
    const worst = trades.reduce((min, trade) => (trade.pnl < min ? trade.pnl : min), 0);
    const marginUsed = (snapshot?.positions ?? []).reduce((sum, position) => sum + position.margin, 0);
    return { wins: wins.length, losses: losses.length, winRate, best, worst, marginUsed };
  }, [snapshot]);

  const exportHistory = () => {
    if (!snapshot) return;
    const header = 'id,symbol,side,quantity,entryPrice,exitPrice,pnl,reason,openedAt,closedAt\n';
    const lines = snapshot.trades
      .map((trade) =>
        [
          trade.id,
          trade.symbol,
          trade.side,
          trade.quantity,
          trade.entryPrice,
          trade.exitPrice,
          trade.pnl,
          trade.reason,
          trade.openedAt,
          trade.closedAt,
        ].join(','),
      )
      .join('\n');
    downloadBlob(new Blob([header + lines], { type: 'text/csv' }), 'nova-paper-history.csv');
    toast({ title: 'Export ready', message: 'Paper trade history downloaded as CSV.', tone: 'success' });
  };

  const doReset = async () => {
    setBusy(true);
    try {
      await reset();
      toast({ title: 'Paper account reset', message: 'Balance restored to $100,000.', tone: 'success' });
      setResetOpen(false);
    } catch {
      toast({ title: 'Reset failed', message: 'Try again in a moment.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <Page>
        <PageHeader
          eyebrow="Paper portfolio"
          title="Portfolio"
          description="Track a risk-free $100,000 paper account with live crypto marks and simulated FX & equity pricing."
        />
        <EmptyState
          icon={<Wallet size={18} />}
          title="Sign in to view your paper portfolio"
          description="Your equity curve, open positions, working orders and realised P&L sync across sessions."
          action={
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={() => setAuthOpen(true, 'login')}>
                Sign in
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setAuthOpen(true, 'register')}>
                Create account
              </Button>
            </div>
          }
        />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Paper portfolio"
        title="Portfolio"
        description="Simulated $100,000 account. Positions are marked with live crypto tickers and deterministic FX / equity simulations."
        actions={
          <>
            <Badge tone="warning">Simulated funds</Badge>
            <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={exportHistory} disabled={!snapshot?.trades.length}>
              Export CSV
            </Button>
            <Button size="sm" variant="secondary" icon={<RotateCcw size={13} />} onClick={() => setResetOpen(true)}>
              Reset
            </Button>
            <Button size="sm" variant="primary" icon={<Wallet size={13} />} onClick={() => navigate('/')}>
              Trade now
            </Button>
          </>
        }
      />

      {!snapshot ? (
        <div className="panel p-8 text-center text-[12px] text-nova-muted">Loading paper account…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            <Stat
              label="Total equity"
              value={formatCurrency(snapshot.totalEquity, 2)}
              sub={`Started at ${formatCurrency(snapshot.initialBalance, 0)}`}
              tone={snapshot.totalEquity >= snapshot.initialBalance ? 'up' : 'down'}
            />
            <Stat
              label="Return"
              value={`${snapshot.returnPct >= 0 ? '+' : ''}${snapshot.returnPct.toFixed(2)}%`}
              tone={snapshot.returnPct >= 0 ? 'up' : 'down'}
              sub={`${formatCurrency(snapshot.totalEquity - snapshot.initialBalance, 2)} vs start`}
            />
            <Stat label="Cash" value={formatCurrency(snapshot.cash, 0)} sub="Available for margin" />
            <Stat
              label="Unrealised P&L"
              value={formatCurrency(snapshot.unrealizedPnl, 2)}
              tone={snapshot.unrealizedPnl >= 0 ? 'up' : 'down'}
              sub={`${snapshot.positions.length} open position${snapshot.positions.length === 1 ? '' : 's'}`}
            />
            <Stat
              label="Realised P&L"
              value={formatCurrency(snapshot.realizedPnl, 2)}
              tone={snapshot.realizedPnl >= 0 ? 'up' : 'down'}
              sub={`${snapshot.trades.length} closed trade${snapshot.trades.length === 1 ? '' : 's'}`}
            />
            <Stat
              label="Win rate"
              value={metrics.winRate === null ? '—' : `${metrics.winRate.toFixed(0)}%`}
              sub={metrics.winRate === null ? 'No closed trades yet' : `${metrics.wins}W / ${metrics.losses}L`}
            />
          </div>

          <div className="mt-3 grid gap-3 xl:grid-cols-[1fr_320px]">
            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-nova-line px-3.5 py-2.5">
                <div>
                  <p className="text-[12.5px] font-semibold text-nova-text">Equity curve</p>
                  <p className="text-[10px] text-nova-muted">
                    Marked every sync · updated {formatDateTime(snapshot.updatedAt)}
                  </p>
                </div>
                <Badge tone={snapshot.returnPct >= 0 ? 'success' : 'danger'}>
                  {snapshot.returnPct >= 0 ? '+' : ''}
                  {snapshot.returnPct.toFixed(2)}%
                </Badge>
              </div>
              <EquityCurve points={snapshot.equity} />
            </div>

            <div className="panel">
              <div className="border-b border-nova-line px-3.5 py-2.5">
                <p className="text-[12.5px] font-semibold text-nova-text">Risk snapshot</p>
                <p className="text-[10px] text-nova-muted">Exposure and trade quality</p>
              </div>
              <div className="space-y-2.5 p-3.5 text-[11px]">
                <Row label="Buying power" value={formatCurrency(snapshot.buyingPower, 0)} />
                <Row label="Margin in use" value={formatCurrency(metrics.marginUsed, 0)} />
                <Row label="Working orders" value={String(snapshot.orders.length)} />
                <div className="divider" />
                <Row
                  label="Best trade"
                  value={metrics.best ? formatCurrency(metrics.best, 2) : '—'}
                  tone="up"
                />
                <Row
                  label="Worst trade"
                  value={metrics.worst ? formatCurrency(metrics.worst, 2) : '—'}
                  tone="down"
                />
                <Row label="Average exposure" value={`${((metrics.marginUsed / Math.max(snapshot.totalEquity, 1)) * 100).toFixed(1)}%`} />
                <div className="mt-3 rounded-lg border border-nova-line bg-white/[0.02] p-2.5 text-[10px] leading-relaxed text-nova-muted">
                  Paper positions use 1× notional margin. Stop-loss and take-profit levels are evaluated by the
                  backend on every sync and ticker refresh.
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  full
                  icon={<RotateCcw size={12} />}
                  onClick={() => void sync()}
                >
                  Mark to market now
                </Button>
              </div>
            </div>
          </div>

          <div className="panel mt-3 overflow-hidden">
            <div className="flex items-center gap-1 border-b border-nova-line p-2">
              {(
                [
                  { id: 'positions', label: 'Positions', icon: Wallet, count: snapshot.positions.length },
                  { id: 'orders', label: 'Orders', icon: ListOrdered, count: snapshot.orders.length },
                  { id: 'history', label: 'History', icon: History, count: snapshot.trades.length },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      'flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                      tab === item.id ? 'bg-white/[0.06] text-nova-text' : 'text-nova-muted hover:text-nova-text',
                    )}
                  >
                    <Icon size={12} /> {item.label}
                    <span className="rounded bg-white/[0.05] px-1 text-[9px] text-nova-muted">{item.count}</span>
                  </button>
                );
              })}
            </div>
            <div className="max-h-[420px] overflow-auto">
              {tab === 'positions' && <PositionsTable />}
              {tab === 'orders' && <OrdersTable />}
              {tab === 'history' && <TradeHistoryTable />}
            </div>
          </div>
        </>
      )}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset paper account?"
        description="All positions, orders and trade history will be cleared and the balance restored to $100,000."
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" loading={busy} onClick={() => void doReset()}>
              Reset account
            </Button>
          </>
        }
      >
        <p className="text-[12px] leading-relaxed text-nova-muted">
          This cannot be undone. Watchlists, alerts and drawings are not affected.
        </p>
      </Modal>
    </Page>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-nova-muted">{label}</span>
      <span className={cn('num text-nova-text', tone === 'up' && 'text-up', tone === 'down' && 'text-down')}>
        {value}
      </span>
    </div>
  );
}
