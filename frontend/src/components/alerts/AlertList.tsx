import { useState } from 'react';
import { BellPlus, BellRing, Trash2 } from 'lucide-react';
import { useAlertStore } from '../../stores/alertStore';
import { useMarketStore } from '../../stores/marketStore';
import { metaFor } from '../../lib/catalog';
import { cn, formatPrice, relativeTime } from '../../lib/utils';
import { Badge } from '../ui/Bits';
import { Button } from '../ui/Button';
import { AlertDialog } from './AlertDialog';

export function AlertList({ compact = false }: { compact?: boolean }) {
  const alerts = useAlertStore((state) => state.alerts);
  const toggle = useAlertStore((state) => state.toggle);
  const remove = useAlertStore((state) => state.remove);
  const clearTriggered = useAlertStore((state) => state.clearTriggered);
  const tickers = useMarketStore((state) => state.tickers);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'triggered'>('all');

  const visible = alerts.filter((alert) =>
    filter === 'all' ? true : filter === 'active' ? alert.enabled : Boolean(alert.triggeredAt),
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-nova-line px-3 py-1.5">
        {compact && <span className="label">Alerts</span>}
        <div className="flex items-center gap-0.5">
          {(['all', 'active', 'triggered'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              className={cn(
                'rounded px-1.5 py-1 text-[10px] capitalize',
                filter === option ? 'bg-white/[0.06] text-nova-text' : 'text-nova-muted hover:text-nova-text',
              )}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {alerts.some((alert) => alert.triggeredAt) && (
            <button type="button" onClick={clearTriggered} className="text-[10px] text-nova-muted hover:text-nova-text">
              Clear triggered
            </button>
          )}
          <Button size="xs" variant="primary" icon={<BellPlus size={11} />} onClick={() => setOpen(true)}>
            New alert
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <BellRing size={18} className="text-[#3d4757]" />
            <p className="text-[11.5px] text-nova-muted">No {filter === 'all' ? '' : filter} alerts.</p>
            <p className="max-w-xs text-[10px] text-[#5d687c]">
              Set price, 24h change or RSI thresholds; alerts are checked in the browser and can raise desktop
              notifications.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#1a1f2b]">
            {visible.map((alert) => {
              const meta = metaFor(alert.symbol);
              const current =
                alert.type === 'price'
                  ? tickers[alert.symbol]?.price
                  : alert.type === 'percent'
                    ? tickers[alert.symbol]?.change24h
                    : undefined;
              const metric =
                alert.type === 'price' ? 'Price' : alert.type === 'percent' ? '24h change' : '1H RSI';
              return (
                <div key={alert.id} className="flex items-center gap-2.5 px-3 py-2">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      alert.triggeredAt ? 'bg-nova-green' : alert.enabled ? 'bg-amber-400' : 'bg-[#3d4757]',
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[11.5px] text-nova-text">
                      <span className="mono">{alert.symbol}</span>
                      <span className="text-[10px] text-nova-muted">
                        {metric} {alert.condition === 'above' ? '≥' : '≤'}{' '}
                        <span className="num text-nova-text">
                          {alert.type === 'price' ? formatPrice(alert.value, meta?.precision) : alert.value}
                          {alert.type === 'percent' ? '%' : ''}
                        </span>
                      </span>
                      {alert.triggeredAt && <Badge tone="success">triggered</Badge>}
                    </p>
                    <p className="text-[9.5px] text-[#5d687c]">
                      {alert.triggeredAt
                        ? `Triggered ${relativeTime(alert.triggeredAt)}`
                        : `Created ${relativeTime(alert.createdAt)}`}
                      {current !== undefined && (
                        <>
                          {' '}
                          · now{' '}
                          <span className="num">
                            {alert.type === 'price' ? formatPrice(current, meta?.precision) : `${current.toFixed(2)}%`}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggle(alert.id)}
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[9.5px]',
                      alert.enabled
                        ? 'bg-nova-green/10 text-up hover:bg-nova-green/20'
                        : 'bg-white/[0.04] text-nova-muted hover:text-nova-text',
                    )}
                  >
                    {alert.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(alert.id)}
                    className="rounded p-1 text-[#5d687c] hover:bg-nova-red/10 hover:text-down"
                    aria-label="Delete alert"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
