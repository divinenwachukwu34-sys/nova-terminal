import { NavLink } from 'react-router-dom';
import {
  BellRing,
  CalendarDays,
  CandlestickChart,
  ListFilter,
  Newspaper,
  Settings,
  Wallet,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAlertStore } from '../../stores/alertStore';

const NAV = [
  { to: '/', label: 'Terminal', icon: CandlestickChart, end: true },
  { to: '/screener', label: 'Screener', icon: ListFilter },
  { to: '/portfolio', label: 'Portfolio', icon: Wallet },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/alerts', label: 'Alerts', icon: BellRing },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function NavRail() {
  const activeAlerts = useAlertStore(
    (state) => state.alerts.filter((a) => a.enabled).length,
  );

  return (
    <nav className="flex h-full w-[60px] shrink-0 flex-col items-center gap-2 border-r border-nova-line bg-[#0d1016] py-3">
      <NavLink
        to="/"
        className="group mb-2 flex h-9 w-9 items-center justify-center"
        aria-label="NOVA Terminal home"
      >
        <span className="nova-orb h-7 w-7 rounded-full transition-transform duration-300 group-hover:scale-110" />
      </NavLink>
      <div className="mb-2 h-px w-6 bg-nova-line" />
      {NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => cn('nav-item', isActive && 'active')}
            title={item.label}
            aria-label={item.label}
          >
            <Icon size={18} strokeWidth={1.8} />
            {item.to === '/alerts' && activeAlerts > 0 && (
              <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-nova-violet px-0.5 text-[8px] font-semibold text-white">
                {activeAlerts > 9 ? '9+' : activeAlerts}
              </span>
            )}
            <span className="pointer-events-none absolute left-[52px] z-50 hidden whitespace-nowrap rounded-md border border-nova-line bg-[#171b25] px-2 py-1 text-[11px] text-nova-text shadow-panel group-hover:block">
              {item.label}
            </span>
            <span className="sr-only">{item.label}</span>
          </NavLink>
        );
      })}
      <div className="mt-auto flex flex-col items-center gap-2">
        <span className="mono text-[8px] uppercase tracking-[0.18em] text-[#465166] [writing-mode:vertical-rl]">
          v1.0
        </span>
      </div>
    </nav>
  );
}
