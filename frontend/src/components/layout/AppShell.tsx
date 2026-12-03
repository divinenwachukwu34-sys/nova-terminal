import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { NavRail } from './NavRail';
import { TopBar } from './TopBar';
import { TickerStrip } from './TickerStrip';
import { MobileNav } from './MobileNav';
import { ToastHost } from '../ui/Feedback';
import { SymbolSearch } from '../SymbolSearch';
import { AuthModal } from '../AuthModal';
import { useUiStore } from '../../stores/uiStore';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

export function AppShell() {
  const preferences = useUiStore((state) => state.preferences);
  useKeyboardShortcuts();

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', preferences.reduceMotion);
  }, [preferences.reduceMotion]);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-nova-bg">
      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:flex">
          <NavRail />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <TickerStrip />
          <main className="min-h-0 flex-1">
            <Outlet />
          </main>
        </div>
      </div>
      <MobileNav />
      <ToastHost />
      <SymbolSearch />
      <AuthModal />
    </div>
  );
}
