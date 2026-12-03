import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Crosshair, Pencil, Trash2, X } from 'lucide-react';
import type { PaperPosition } from '../../types';
import { usePaperStore } from '../../stores/paperStore';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { cn, formatDateTime, formatPrice } from '../../lib/utils';
import { Badge } from '../ui/Bits';
import { EmptyState } from '../ui/Feedback';
import { Modal } from '../ui/Modal';
import { Field, Input } from '../ui/Form';
import { Button } from '../ui/Button';
import { metaFor } from '../../lib/catalog';
import { ApiError } from '../../services/api';

function markPrice(position: PaperPosition, prices: Record<string, number>, tickerPrice?: number): number {
  return tickerPrice ?? prices[position.symbol] ?? position.entryPrice;
}

function pnlOf(position: PaperPosition, mark: number): number {
  return position.side === 'long'
    ? (mark - position.entryPrice) * position.quantity
    : (position.entryPrice - mark) * position.quantity;
}

export function PositionsTable({ dense = false }: { dense?: boolean }) {
  const snapshot = usePaperStore((state) => state.snapshot);
  const close = usePaperStore((state) => state.close);
  const update = usePaperStore((state) => state.update);
  const tickers = useMarketStore((state) => state.tickers);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const toast = useUiStore((state) => state.toast);
  const navigate = useNavigate();
  const [edit, setEdit] = useState<PaperPosition | null>(null);
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [busy, setBusy] = useState(false);

  if (!snapshot) {
    return (
      <EmptyState
        compact
        title="No paper account connected"
        description="Sign in to access your $100,000 simulated account."
      />
    );
  }

  if (!snapshot.positions.length) {
    return (
      <EmptyState
        compact
        icon={<Crosshair size={16} />}
        title="No open positions"
        description="Place a market or limit order from the trade panel to see live P&L here."
      />
    );
  }

  const openEditor = (position: PaperPosition) => {
    setEdit(position);
    setStopLoss(position.stopLoss ? String(position.stopLoss) : '');
    setTakeProfit(position.takeProfit ? String(position.takeProfit) : '');
  };

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      await update(edit.id, {
        stopLoss: stopLoss ? Number(stopLoss) : null,
        takeProfit: takeProfit ? Number(takeProfit) : null,
      });
      toast({ title: 'Risk levels updated', message: edit.symbol, tone: 'success' });
      setEdit(null);
    } catch (error) {
      toast({
        title: 'Could not update position',
        message: error instanceof ApiError ? error.message : 'Try again.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const closePosition = async (position: PaperPosition) => {
    try {
      await close(position.id);
      toast({ title: 'Position closed', message: `${position.side} ${position.symbol}`, tone: 'success' });
    } catch (error) {
      toast({
        title: 'Could not close position',
        message: error instanceof ApiError ? error.message : 'Try again.',
        tone: 'error',
      });
    }
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Instrument</th>
              <th>Side</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Entry</th>
              <th className="text-right">Mark</th>
              <th className="text-right">SL / TP</th>
              <th className="text-right">Margin</th>
              <th className="text-right">Unrealised</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {snapshot.positions.map((position) => {
              const ticker = tickers[position.symbol];
              const meta = metaFor(position.symbol);
              const mark = markPrice(position, snapshot.prices, ticker?.price);
              const pnl = pnlOf(position, mark);
              const pnlPct = position.margin > 0 ? (pnl / position.margin) * 100 : 0;
              return (
                <tr key={position.id}>
                  <td>
                    <button
                      type="button"
                      className="text-left"
                      onClick={() => {
                        setSelectedSymbol(position.symbol);
                        navigate('/');
                      }}
                    >
                      <span className="mono block text-[11.5px] font-medium text-nova-text">{position.symbol}</span>
                      {!dense && (
                        <span className="block text-[9.5px] text-nova-muted">{formatDateTime(position.openedAt)}</span>
                      )}
                    </button>
                  </td>
                  <td>
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase',
                        position.side === 'long'
                          ? 'bg-nova-green/10 text-up'
                          : 'bg-nova-red/10 text-down',
                      )}
                    >
                      {position.side === 'long' ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                      {position.side}
                    </span>
                  </td>
                  <td className="num text-right text-[11px]">{formatPrice(position.quantity, meta?.qtyPrecision ?? 4)}</td>
                  <td className="num text-right text-[11px]">{formatPrice(position.entryPrice, meta?.precision)}</td>
                  <td className="num text-right text-[11px] text-nova-text">{formatPrice(mark, meta?.precision)}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => openEditor(position)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
                    >
                      {position.stopLoss ? formatPrice(position.stopLoss, meta?.precision) : '—'} /{' '}
                      {position.takeProfit ? formatPrice(position.takeProfit, meta?.precision) : '—'}
                      <Pencil size={9} />
                    </button>
                  </td>
                  <td className="num text-right text-[11px] text-nova-muted">
                    ${position.margin.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </td>
                  <td className={cn('num text-right text-[11px] font-medium', pnl >= 0 ? 'text-up' : 'text-down')}>
                    {pnl >= 0 ? '+' : '−'}${Math.abs(pnl).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    <span className="block text-[9px] opacity-75">{pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%</span>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => void closePosition(position)}
                      className="rounded-md border border-nova-line px-1.5 py-1 text-[9.5px] text-nova-muted transition-colors hover:border-nova-red/40 hover:bg-nova-red/10 hover:text-down"
                    >
                      Close
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(edit)}
        onClose={() => setEdit(null)}
        title={`Risk levels · ${edit?.symbol ?? ''}`}
        description="Set optional stop-loss and take-profit prices. Leave blank to remove."
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" loading={busy} onClick={() => void save()}>
              Save levels
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stop loss">
            <Input
              type="number"
              step="any"
              value={stopLoss}
              onChange={(event) => setStopLoss(event.target.value)}
              placeholder={edit ? String(edit.entryPrice) : ''}
            />
          </Field>
          <Field label="Take profit">
            <Input
              type="number"
              step="any"
              value={takeProfit}
              onChange={(event) => setTakeProfit(event.target.value)}
              placeholder={edit ? String(edit.entryPrice) : ''}
            />
          </Field>
        </div>
        {edit && (
          <p className="mt-3 text-[10.5px] text-nova-muted">
            {edit.side === 'long'
              ? 'Stop-loss is normally below entry; take-profit above.'
              : 'Stop-loss is normally above entry; take-profit below.'}
          </p>
        )}
      </Modal>
    </>
  );
}

export function OrdersTable() {
  const snapshot = usePaperStore((state) => state.snapshot);
  const cancel = usePaperStore((state) => state.cancel);
  const toast = useUiStore((state) => state.toast);
  const tickers = useMarketStore((state) => state.tickers);

  if (!snapshot) return null;
  if (!snapshot.orders.length) {
    return (
      <EmptyState compact title="No working orders" description="Limit orders waiting for a fill appear here." />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="table-shell">
        <thead>
          <tr>
            <th>Instrument</th>
            <th>Side</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Limit</th>
            <th className="text-right">Distance</th>
            <th>Placed</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {snapshot.orders.map((order) => {
            const meta = metaFor(order.symbol);
            const price = tickers[order.symbol]?.price;
            const distance = price ? ((order.limitPrice - price) / price) * 100 : null;
            return (
              <tr key={order.id}>
                <td className="mono text-[11.5px] text-nova-text">{order.symbol}</td>
                <td>
                  <Badge tone={order.side === 'buy' ? 'success' : 'danger'}>{order.side}</Badge>
                </td>
                <td className="num text-right text-[11px]">{formatPrice(order.quantity, meta?.qtyPrecision ?? 4)}</td>
                <td className="num text-right text-[11px]">{formatPrice(order.limitPrice, meta?.precision)}</td>
                <td className={cn('num text-right text-[11px]', (distance ?? 0) >= 0 ? 'text-up' : 'text-down')}>
                  {distance === null ? '—' : `${distance >= 0 ? '+' : ''}${distance.toFixed(2)}%`}
                </td>
                <td className="text-[10px] text-nova-muted">{formatDateTime(order.createdAt)}</td>
                <td className="text-right">
                  <button
                    type="button"
                    onClick={() =>
                      void cancel(order.id).catch((error) =>
                        toast({
                          title: 'Could not cancel order',
                          message: error instanceof ApiError ? error.message : 'Try again.',
                          tone: 'error',
                        }),
                      )
                    }
                    className="rounded p-1 text-[#5d687c] hover:bg-nova-red/10 hover:text-down"
                    aria-label="Cancel order"
                  >
                    <X size={11} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TradeHistoryTable() {
  const snapshot = usePaperStore((state) => state.snapshot);
  if (!snapshot) return null;
  if (!snapshot.trades.length) {
    return <EmptyState compact title="No closed trades yet" description="Your realised P&L history will appear here." />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="table-shell">
        <thead>
          <tr>
            <th>Instrument</th>
            <th>Side</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Entry</th>
            <th className="text-right">Exit</th>
            <th className="text-right">P&L</th>
            <th>Closed</th>
          </tr>
        </thead>
        <tbody>
          {[...snapshot.trades].reverse().slice(0, 40).map((trade) => (
            <tr key={trade.id}>
              <td className="mono text-[11.5px] text-nova-text">{trade.symbol}</td>
              <td>
                <Badge tone={trade.side === 'long' ? 'success' : 'danger'}>{trade.side}</Badge>
              </td>
              <td className="num text-right text-[11px]">{formatPrice(trade.quantity, 4)}</td>
              <td className="num text-right text-[11px]">{formatPrice(trade.entryPrice)}</td>
              <td className="num text-right text-[11px]">{formatPrice(trade.exitPrice)}</td>
              <td className={cn('num text-right text-[11px] font-medium', trade.pnl >= 0 ? 'text-up' : 'text-down')}>
                {trade.pnl >= 0 ? '+' : '−'}${Math.abs(trade.pnl).toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </td>
              <td className="text-[10px] text-nova-muted">
                {formatDateTime(trade.closedAt)}
                <span className="ml-1 text-[9px] uppercase text-[#5d687c]">{trade.reason}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DeleteIcon() {
  return <Trash2 size={12} />;
}
