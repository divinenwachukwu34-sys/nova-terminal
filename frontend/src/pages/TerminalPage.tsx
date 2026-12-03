import { BarChart3, BellRing, Newspaper, Star, Wallet } from 'lucide-react';
import { ChartPanel } from '../components/chart/ChartPanel';
import { WatchlistPanel } from '../components/panels/WatchlistPanel';
import { IntelPanel } from '../components/panels/IntelPanel';
import { TradePanel } from '../components/panels/TradePanel';
import { BottomDock } from '../components/panels/BottomDock';
import { AlertList } from '../components/alerts/AlertList';
import { useUiStore } from '../stores/uiStore';
import { useIsMobile } from '../hooks/useUi';
import { cn } from '../lib/utils';

const MOBILE_TABS = [
  { id: 'chart', label: 'Chart', icon: BarChart3 },
  { id: 'watchlist', label: 'Watchlist', icon: Star },
  { id: 'intel', label: 'Intel', icon: Newspaper },
  { id: 'trade', label: 'Paper', icon: Wallet },
  { id: 'alerts', label: 'Alerts', icon: BellRing },
] as const;

export function TerminalPage() {
  const rightPanelOpen = useUiStore((state) => state.rightPanelOpen);
  const mobileTab = useUiStore((state) => state.mobilePanel);
  const setMobileTab = useUiStore((state) => state.setMobilePanel);
  const isMobile = useIsMobile(1024);

  if (isMobile) {
    return (
      <div className="flex h-full flex-col bg-nova-bg">
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-nova-line bg-[#0d1016] px-2 py-1.5 no-scrollbar">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={cn(
                  'flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                  mobileTab === tab.id
                    ? 'bg-nova-violet/15 text-accent'
                    : 'text-nova-muted hover:text-nova-text',
                )}
              >
                <Icon size={12} /> {tab.label}
              </button>
            );
          })}
        </div>
        <div className="min-h-0 flex-1">
          {mobileTab === 'chart' && <ChartPanel />}
          {mobileTab === 'watchlist' && (
            <div className="h-full bg-nova-surface">
              <WatchlistPanel />
            </div>
          )}
          {mobileTab === 'intel' && (
            <div className="h-full bg-nova-surface">
              <IntelPanel />
            </div>
          )}
          {mobileTab === 'trade' && (
            <div className="h-full bg-nova-surface">
              <TradePanel />
            </div>
          )}
          {mobileTab === 'alerts' && (
            <div className="h-full bg-nova-surface">
              <AlertList />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1">
          <ChartPanel />
        </div>
        {rightPanelOpen && (
          <aside className="hidden w-[318px] shrink-0 flex-col border-l border-nova-line bg-nova-surface xl:flex 2xl:w-[336px]">
            <div className="flex min-h-0 flex-[1.05] flex-col">
              <WatchlistPanel />
            </div>
            <div className="flex min-h-0 flex-1 flex-col border-t border-nova-line">
              <IntelPanel />
            </div>
          </aside>
        )}
      </div>
      <BottomDock />
    </div>
  );
}
