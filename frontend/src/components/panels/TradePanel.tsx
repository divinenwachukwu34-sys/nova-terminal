import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  Info,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { usePaperStore } from '../../stores/paperStore';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { metaFor } from '../../lib/catalog';
import { cn, formatCurrency, formatPrice } from '../../lib/utils';
import { ApiError } from '../../services/api';
import { Badge } from '../ui/Bits';
import { Button } from '../ui/Button';
import { PositionsTable } from './Positions';

export function TradePanel({ compact = false }: { compact?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const snapshot = usePaperStore((state) => state.snapshot);
  const place = usePaperStore((state) => state.place);
  const loading = usePaperStore((state) => state.loading);
  const symbol = useMarketStore((state) => state.selectedSymbol);
  const tickers = useMarketStore((state) => state.tickers);
  const setAuthOpen = useUiStore((state) => state.setAuthOpen);
  const setDockTab = useUiStore((state) => state.setDockTab);
  const toast = useUiStore((state) => state.toast);
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [type, setType] = useState<'market' | 'limit'>('market');
  const [quantity, setQuantity] = useState('');
  const [limitPrice, setLimitPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [showRisk, setShowRisk] = useState(false);
  const [busy, setBusy] = useState(false);

  const meta = metaFor(symbol);
  const ticker = tickers[symbol];
  const price = ticker?.price ?? meta?.basePrice ?? 0;
  const qty = Number(quantity) || 0;
  const limit = Number(limitPrice) || 0;
  const executionPrice = type === 'limit' ? limit : price;
  const notional = qty * executionPrice;
  const buyingPower = snapshot?.buyingPower ?? 0;
  const overBudget = notional > buyingPower;
  const canSubmit =
    Boolean(user) &&
    qty > 0 &&
    executionPrice > 0 &&
    !overBudget &&
    (type === 'market' || limit > 0);

  useEffect(() => {
    setLimitPrice(String(Number(price.toFixed(meta?.precision ?? 4)) || ''));
    setQuantity('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  const setPercent = (percent: number) => {
    if (!price || !buyingPower) return;
    const raw = (buyingPower * percent) / price;
    const factor = Math.pow(10, meta?.qtyPrecision ?? 4);
    setQuantity(String(Number((Math.floor(raw * factor) / factor).toFixed(meta?.qtyPrecision ?? 4))));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    try {
      await place({
        symbol,
        side,
        type,
        quantity: qty,
        limitPrice: type === 'limit' ? limit : undefined,
        stopLoss: stopLoss ? Number(stopLoss) : undefined,
        takeProfit: takeProfit ? Number(takeProfit) : undefined,
      });
      toast({
        title: type === 'market' ? 'Market order filled' : 'Limit order working',
        message: `${side === 'buy' ? 'Long' : 'Short'} ${qty} ${meta?.base ?? symbol} · ${symbol}`,
        tone: 'success',
      });
      setQuantity('');
      if (compact) setDockTab('positions');
    } catch (error) {
      toast({
        title: 'Order rejected',
        message: error instanceof ApiError ? error.message : 'The paper engine could not fill this order.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(
    () => [
      { label: 'Equity', value: formatCurrency(snapshot?.totalEquity ?? 0, 2), tone: 'neutral' as const },
      {
        label: 'Unrealised',
        value: formatCurrency(snapshot?.unrealizedPnl ?? 0, 2),
        tone: (snapshot?.unrealizedPnl ?? 0) >= 0 ? ('up' as const) : ('down' as const),
      },
      { label: 'Cash', value: formatCurrency(snapshot?.cash ?? 0, 0), tone: 'neutral' as const },
      {
        label: 'Return',
        value: `${(snapshot?.returnPct ?? 0) >= 0 ? '+' : ''}${(snapshot?.returnPct ?? 0).toFixed(2)}%`,
        tone: (snapshot?.returnPct ?? 0) >= 0 ? ('up' as const) : ('down' as const),
      },
    ],
    [snapshot],
  );

  if (!user) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-nova-line bg-nova-panel text-accent">
          <Lock size={18} />
        </span>
        <div>
          <p className="text-[13px] font-medium text-nova-text">Sign in to paper trade</p>
          <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-nova-muted">
            Open a free account to trade a simulated $100,000 portfolio with live crypto prices and simulated FX &
            equities.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="primary" onClick={() => setAuthOpen(true, 'login')}>
            Sign in
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAuthOpen(true, 'register')}>
            Create account
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 overflow-x-auto border-b border-nova-line px-3 py-1.5 no-scrollbar">
        <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-nova-muted">
          <Wallet size={11} className="text-accent" /> Paper account
        </span>
        {stats.map((stat) => (
          <span key={stat.label} className="flex shrink-0 items-baseline gap-1.5 text-[10px] text-nova-muted">
            {stat.label}
            <span
              className={cn(
                'num text-[11px] font-medium',
                stat.tone === 'up' ? 'text-up' : stat.tone === 'down' ? 'text-down' : 'text-nova-text',
              )}
            >
              {stat.value}
            </span>
          </span>
        ))}
        <Badge tone="warning" className="ml-auto hidden shrink-0 sm:inline-flex">
          Simulated funds
        </Badge>
      </div>

      <div className={cn('grid min-h-0 flex-1 gap-0', compact ? 'lg:grid-cols-[330px_1fr]' : 'xl:grid-cols-[360px_1fr]')}>
        <form
          onSubmit={submit}
          className="flex min-h-0 flex-col gap-2.5 overflow-y-auto border-b border-nova-line p-3 lg:border-b-0 lg:border-r"
        >
          <div className="flex items-center gap-2">
            <span className="mono text-[13px] font-semibold text-nova-text">{symbol}</span>
            <span className="num text-[12px] text-nova-muted">{formatPrice(price, meta?.precision)}</span>
            <button
              type="button"
              onClick={() => setDockTab('positions')}
              className="ml-auto text-[10px] text-nova-muted hover:text-nova-text"
            >
              {snapshot?.positions.length ?? 0} open
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSide('buy')}
              className={cn(
                'flex h-8 items-center justify-center gap-1.5 rounded-lg border text-[11.5px] font-semibold transition-all',
                side === 'buy'
                  ? 'border-nova-green/40 bg-nova-green/15 text-up'
                  : 'border-nova-line text-nova-muted hover:text-nova-text',
              )}
            >
              <ArrowUpRight size={13} /> Buy / Long
            </button>
            <button
              type="button"
              onClick={() => setSide('sell')}
              className={cn(
                'flex h-8 items-center justify-center gap-1.5 rounded-lg border text-[11.5px] font-semibold transition-all',
                side === 'sell'
                  ? 'border-nova-red/40 bg-nova-red/15 text-down'
                  : 'border-nova-line text-nova-muted hover:text-nova-text',
              )}
            >
              <ArrowDownRight size={13} /> Sell / Short
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-nova-line bg-[#0f1219] p-0.5">
            {(['market', 'limit'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setType(option);
                  if (option === 'limit' && !limitPrice) {
                    setLimitPrice(String(Number(price.toFixed(meta?.precision ?? 4))));
                  }
                }}
                className={cn(
                  'h-6 flex-1 rounded text-[10.5px] font-medium capitalize transition-colors',
                  type === option ? 'bg-nova-panel text-nova-text' : 'text-nova-muted hover:text-nova-text',
                )}
              >
                {option}
              </button>
            ))}
          </div>

          {type === 'limit' && (
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-nova-muted">
                Limit price
              </span>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  value={limitPrice}
                  onChange={(event) => setLimitPrice(event.target.value)}
                  className="input num pr-12 text-[12px]"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9.5px] text-nova-muted">
                  USD
                </span>
              </div>
            </label>
          )}

          <label className="block">
            <span className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-nova-muted">
              Quantity
              <span className="normal-case tracking-normal text-[#5d687c]">{meta?.base ?? 'units'}</span>
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuantity(String(Math.max(0, Number((qty - 1).toFixed(meta?.qtyPrecision ?? 4)))))}
                className="absolute left-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-nova-muted hover:bg-white/[0.06] hover:text-nova-text"
                aria-label="Decrease quantity"
              >
                <Minus size={11} />
              </button>
              <input
                type="number"
                step="any"
                min="0"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="0.00"
                className="input num px-8 text-center text-[12px]"
              />
              <button
                type="button"
                onClick={() =>
                  setQuantity(String(Number(((qty || 0) + 1).toFixed(meta?.qtyPrecision ?? 4))))
                }
                className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-nova-muted hover:bg-white/[0.06] hover:text-nova-text"
                aria-label="Increase quantity"
              >
                <Plus size={11} />
              </button>
            </div>
          </label>

          <div className="flex items-center gap-1">
            {[0.25, 0.5, 0.75, 1].map((fraction) => (
              <button
                key={fraction}
                type="button"
                onClick={() => setPercent(fraction)}
                className="flex-1 rounded border border-nova-line bg-white/[0.02] py-1 text-[9.5px] text-nova-muted hover:border-[#354054] hover:text-nova-text"
              >
                {fraction * 100}%
              </button>
            ))}
          </div>

          <div className="space-y-1 rounded-lg border border-nova-line bg-white/[0.02] px-2.5 py-2 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="text-nova-muted">Est. notional</span>
              <span className="num text-nova-text">{formatCurrency(notional, 2)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-nova-muted">Margin required</span>
              <span className={cn('num', overBudget ? 'text-down' : 'text-nova-text')}>
                {formatCurrency(notional, 2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-nova-muted">Buying power</span>
              <span className="num text-nova-text">{formatCurrency(buyingPower, 0)}</span>
            </div>
            {overBudget && (
              <p className="flex items-center gap-1 pt-0.5 text-[9.5px] text-down">
                <Info size={10} /> Notional exceeds available buying power.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowRisk((value) => !value)}
            className="flex items-center gap-1 text-[10px] text-nova-muted hover:text-nova-text"
          >
            <ChevronDown size={11} className={cn('transition-transform', showRisk && 'rotate-180')} />
            Risk management <span className="text-[#5d687c]">(optional)</span>
          </button>

          {showRisk && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[9.5px] uppercase tracking-wide text-nova-muted">Stop loss</span>
                <input
                  type="number"
                  step="any"
                  value={stopLoss}
                  onChange={(event) => setStopLoss(event.target.value)}
                  placeholder="—"
                  className="input num h-8 text-[11px]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] uppercase tracking-wide text-nova-muted">Take profit</span>
                <input
                  type="number"
                  step="any"
                  value={takeProfit}
                  onChange={(event) => setTakeProfit(event.target.value)}
                  placeholder="—"
                  className="input num h-8 text-[11px]"
                />
              </label>
            </div>
          )}

          <Button
            type="submit"
            full
            size="md"
            loading={busy || loading}
            disabled={!canSubmit}
            className={cn(
              'mt-auto',
              side === 'buy' ? 'border border-nova-green/40 bg-nova-green/90 hover:bg-nova-green' : 'border border-nova-red/40 bg-nova-red/90 hover:bg-nova-red',
              'text-white',
            )}
          >
            {type === 'market' ? 'Buy' : 'Place'} {side === 'buy' ? 'Long' : 'Short'} · {symbol}
          </Button>
          <p className="flex items-center justify-center gap-1 text-[9px] text-[#4f5a6d]">
            <ShieldCheck size={9} /> Simulation only · 1× margin · no fees
          </p>
        </form>

        <div className="min-h-0 overflow-auto">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="label">Open positions</span>
            <span className="text-[9.5px] text-[#5d687c]">Mark prices refresh with the feed</span>
          </div>
          <PositionsTable dense={compact} />
        </div>
      </div>
    </div>
  );
}
