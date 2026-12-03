import { BellRing, ChevronDown, ListOrdered, Wallet } from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { usePaperStore } from '../../stores/paperStore';
import { useAlertStore } from '../../stores/alertStore';
import { cn } from '../../lib/utils';
import { TradePanel } from './TradePanel';
import { OrdersTable, PositionsTable } from './Positions';
import { AlertList } from '../alerts/AlertList';

const TABS = [
  { id: 'trade', label: 'Trade', icon: Wallet },
  { id: 'positions', label: 'Positions & orders', icon: ListOrdered },
  { id: 'alerts', label: 'Alerts', icon: BellRing },
] as const;

export function BottomDock() {
  const open = useUiStore((state) => state.bottomDockOpen);
  const setOpen = useUiStore((state) => state.setBottomDockOpen);
  const tab = useUiStore((state) => state.dockTab);
  const setTab = useUiStore((state) => state.setDockTab);
  const positions = usePaperStore((state) => state.snapshot?.positions.length ?? 0);
  const orders = usePaperStore((state) => state.snapshot?.orders.length ?? 0);
  const alerts = useAlertStore((state) => state.alerts.filter((alert) => alert.enabled).length);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-7 shrink-0 items-center justify-center gap-1.5 border-t border-nova-line bg-[#0d1016] text-[10px] text-nova-muted transition-colors hover:bg-white/[0.03] hover:text-nova-text"
      >
        <ChevronDown size={11} className="rotate-180" /> Show analysis panel
      </button>
    );
  }

  return (
    <div className="flex h-[272px] shrink-0 flex-col border-t border-nova-line bg-[#0e1117]">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-nova-line px-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const count =
            item.id === 'positions' ? positions + orders : item.id === 'alerts' ? alerts : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-md px-2 text-[10.5px] font-medium transition-colors',
                tab === item.id
                  ? 'bg-white/[0.06] text-nova-text'
                  : 'text-nova-muted hover:text-nova-text',
              )}
            >
              <Icon size={12} />
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.id === 'positions' ? 'Positions' : item.label}</span>
              {count > 0 && (
                <span className="rounded bg-white/[0.07] px-1 text-[9px] text-nova-muted">{count}</span>
              )}
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden text-[9.5px] text-[#5d687c] md:inline">
            Paper trading · $100,000 simulated
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
            aria-label="Collapse panel"
          >
            <ChevronDown size={13} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'trade' && <TradePanel compact />}
        {tab === 'positions' && (
          <div className="grid h-full grid-cols-1 divide-y divide-nova-line overflow-auto lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <div className="min-h-0 overflow-auto">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="label">Open positions</span>
                <span className="text-[9.5px] text-[#5d687c]">{positions} open</span>
              </div>
              <PositionsTable dense />
            </div>
            <div className="min-h-0 overflow-auto">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="label">Working limit orders</span>
                <span className="text-[9.5px] text-[#5d687c]">{orders} working</span>
              </div>
              <OrdersTable />
            </div>
          </div>
        )}
        {tab === 'alerts' && <AlertList compact />}
      </div>
    </div>
  );
}
