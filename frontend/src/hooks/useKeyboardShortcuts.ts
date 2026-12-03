import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '../stores/uiStore';
import { useMarketStore } from '../stores/marketStore';
import { useDrawingStore } from '../stores/chartStore';
import { TIMEFRAMES } from '../lib/catalog';

const TIMEFRAME_KEYS: Record<string, string> = {
  '1': '1m',
  '2': '3m',
  '3': '5m',
  '4': '15m',
  '5': '30m',
  '6': '1h',
  '7': '2h',
  '8': '4h',
  '9': '1d',
  '0': '1w',
};

export function useKeyboardShortcuts(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        useUiStore.getState().setSearchOpen(true);
        return;
      }
      if (typing) return;

      if (event.key === 'Escape') {
        useDrawingStore.getState().setTool('select');
        useUiStore.getState().setSearchOpen(false);
        return;
      }

      if (event.key.toLowerCase() === 'g') {
        // chord state kept simple: g then t/s/p
        const onNext = (next: KeyboardEvent) => {
          const key = next.key.toLowerCase();
          if (key === 't') navigate('/');
          if (key === 's') navigate('/screener');
          if (key === 'p') navigate('/portfolio');
          if (key === 'a') navigate('/alerts');
          if (key === 'n') navigate('/news');
          document.removeEventListener('keydown', onNext);
        };
        document.addEventListener('keydown', onNext, { once: false });
        window.setTimeout(() => document.removeEventListener('keydown', onNext), 1200);
        return;
      }

      if (TIMEFRAME_KEYS[event.key]) {
        const timeframe = TIMEFRAMES.find((t) => t.value === TIMEFRAME_KEYS[event.key]);
        if (timeframe) useMarketStore.getState().setTimeframe(timeframe.value);
      }
      if (event.key.toLowerCase() === 'f') {
        const handle = document.querySelector('[data-chart-area]');
        handle?.scrollIntoView({ block: 'center' });
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [navigate]);
}
