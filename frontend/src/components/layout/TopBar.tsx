import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LayoutPanelLeft,
  LogOut,
  PanelBottom,
  PanelRight,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUiStore } from '../../stores/uiStore';
import { useMarketStore } from '../../stores/marketStore';
import { useAuthStore } from '../../stores/authStore';
import { Avatar, Badge } from '../ui/Bits';
import { IconButton } from '../ui/Button';
import { useClickOutside } from '../../hooks/useUi';

const TITLES: Record<string, string> = {
  '/': 'Terminal',
  '/screener': 'Screener',
  '/portfolio': 'Portfolio',
  '/news': 'News',
  '/calendar': 'Economic calendar',
  '/alerts': 'Price alerts',
  '/settings': 'Settings',
};

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className="mono hidden text-[11px] text-nova-muted tabular-nums lg:inline">
      {now.toLocaleTimeString('en-US', { hour12: false })}{' '}
      <span className="text-[#4b566a]">
        {Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')}
      </span>
    </span>
  );
}

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const feedStatus = useMarketStore((state) => state.feedStatus);
  const feedMode = useMarketStore((state) => state.feedMode);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { setSearchOpen, toggleRightPanel, toggleBottomDock, bottomDockOpen, rightPanelOpen, setAuthOpen } =
    useUiStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useClickOutside<HTMLDivElement>(() => setMenuOpen(false));
  const isTerminal = location.pathname === '/';
  const title = TITLES[location.pathname] ?? 'NOVA';

  const feedLabel =
    feedStatus === 'live' ? 'LIVE FEED' : feedStatus === 'degraded' ? 'POLLING' : feedStatus === 'connecting' ? 'CONNECTING' : 'OFFLINE';
  const feedTone =
    feedStatus === 'live' ? 'success' : feedStatus === 'degraded' ? 'warning' : 'neutral';

  return (
    <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-nova-line bg-[#0d1016]/95 px-3 backdrop-blur md:px-4">
      <Link to="/" className="flex items-center gap-2 md:hidden">
        <span className="nova-orb h-6 w-6 rounded-full" />
        <span className="text-sm font-semibold tracking-tight">NOVA</span>
      </Link>
      <div className="hidden items-center gap-2 md:flex">
        <span className="text-[13px] font-semibold tracking-tight text-nova-text">{title}</span>
        <span className="mono rounded border border-nova-line bg-white/[0.03] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-nova-muted">
          Terminal
        </span>
      </div>

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="group flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-nova-line bg-[#0f1219] px-2.5 text-left text-[12px] text-[#69758b] transition-colors hover:border-[#334054] hover:text-nova-muted md:max-w-[380px]"
      >
        <Search size={14} className="shrink-0" />
        <span className="truncate">Search symbols, markets, news…</span>
        <kbd className="ml-auto hidden shrink-0 rounded border border-nova-line bg-white/[0.03] px-1.5 py-0.5 text-[9px] text-nova-muted md:inline">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <Clock />
        <Badge tone={feedTone as 'success'} dot className="hidden xl:inline-flex">
          {feedLabel}
          {feedMode === 'websocket' && feedStatus === 'live' ? ' · WS' : ''}
        </Badge>
        {isTerminal && (
          <div className="hidden items-center gap-1 md:flex">
            <IconButton
              label="Toggle watchlist / intel panel"
              onClick={toggleRightPanel}
              active={rightPanelOpen}
              className="hidden lg:inline-flex"
            >
              <PanelRight size={16} />
            </IconButton>
            <IconButton
              label="Toggle analysis panel"
              onClick={toggleBottomDock}
              active={bottomDockOpen}
              className="hidden lg:inline-flex"
            >
              <PanelBottom size={16} />
            </IconButton>
          </div>
        )}
        <IconButton label="Alerts" onClick={() => navigate('/alerts')} className="relative">
          <Bell size={16} />
        </IconButton>

        {user ? (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex items-center gap-1.5 rounded-lg p-0.5 pr-1.5 transition-colors hover:bg-white/[0.05]"
            >
              <Avatar name={user.name} size={26} />
              <ChevronDown size={13} className="text-nova-muted" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-xl border border-nova-line bg-[#151922] shadow-panel">
                <div className="border-b border-nova-line px-3.5 py-2.5">
                  <p className="truncate text-[12.5px] font-medium text-nova-text">{user.name}</p>
                  <p className="truncate text-[11px] text-nova-muted">{user.email}</p>
                </div>
                <div className="p-1">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[12px] text-nova-muted transition-colors hover:bg-white/[0.05] hover:text-nova-text"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/settings');
                    }}
                  >
                    <Settings size={14} /> Settings
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[12px] text-nova-muted transition-colors hover:bg-white/[0.05] hover:text-nova-text"
                    onClick={() => {
                      setMenuOpen(false);
                      useUiStore.getState().setDockTab('positions');
                      navigate('/portfolio');
                    }}
                  >
                    <LayoutPanelLeft size={14} /> Portfolio
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[12px] text-down transition-colors hover:bg-nova-red/10"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                      navigate('/');
                    }}
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAuthOpen(true, 'login')}
              className="btn btn-ghost h-8 px-2.5 text-[12px]"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setAuthOpen(true, 'register')}
              className="btn btn-primary h-8 px-3 text-[12px]"
            >
              <UserRound size={14} />
              <span className="hidden sm:inline">Create account</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
