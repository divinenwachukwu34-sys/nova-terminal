import { NavLink } from 'react-router-dom';
import { CandlestickChart, ListFilter, Newspaper, Settings, Wallet } from 'lucide-react';
import { cn } from '../../lib/utils';

const ITEMS = [
  { to: '/', label: 'Terminal', icon: CandlestickChart, end: true },
  { to: '/screener', label: 'Screener', icon: ListFilter },
  { to: '/portfolio', label: 'Portfolio', icon: Wallet },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function MobileNav() {
  return (
    <nav className="flex h-[56px] shrink-0 items-stretch border-t border-nova-line bg-[#0d1016] pb-[env(safe-area-inset-bottom)] lg:hidden">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 text-[9.5px] font-medium transition-colors',
                isActive ? 'text-accent' : 'text-nova-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-6 w-9 items-center justify-center rounded-md transition-colors',
                    isActive && 'bg-nova-violet/15',
                  )}
                >
                  <Icon size={17} strokeWidth={isActive ? 2.1 : 1.8} />
                </span>
                {item.label}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
