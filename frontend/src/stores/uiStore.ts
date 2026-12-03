import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChartType, Timeframe } from '../types';
import type { UserPreferences } from '../types';
import { ACCENTS } from '../lib/catalog';

export interface Preferences {
  accent: string;
  upColor: string;
  downColor: string;
  defaultTimeframe: Timeframe;
  defaultChartType: ChartType;
  compactWatchlist: boolean;
  reduceMotion: boolean;
  currency: string;
  showGrid: boolean;
  showVolume: boolean;
}

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  tone: ToastTone;
}

interface UiState {
  preferences: Preferences;
  rightPanelOpen: boolean;
  bottomDockOpen: boolean;
  dockTab: 'trade' | 'positions' | 'alerts';
  searchOpen: boolean;
  mobilePanel: 'chart' | 'watchlist' | 'intel' | 'trade' | 'alerts';
  recentSymbols: string[];
  toasts: ToastMessage[];
  authOpen: boolean;
  authMode: 'login' | 'register';
  setAuthOpen: (open: boolean, mode?: 'login' | 'register') => void;
  setPreferences: (patch: Partial<Preferences>) => void;
  hydrateServerPreferences: (prefs: UserPreferences) => void;
  toggleRightPanel: () => void;
  setBottomDockOpen: (open: boolean) => void;
  toggleBottomDock: () => void;
  setDockTab: (tab: UiState['dockTab']) => void;
  setSearchOpen: (open: boolean) => void;
  setMobilePanel: (panel: UiState['mobilePanel']) => void;
  addRecentSymbol: (symbol: string) => void;
  toast: (toast: Omit<ToastMessage, 'id'> & { id?: string }) => string;
  dismissToast: (id: string) => void;
}

const DEFAULT_PREFERENCES: Preferences = {
  accent: ACCENTS[0].color,
  upColor: '#22C55E',
  downColor: '#F43F5E',
  defaultTimeframe: '15m',
  defaultChartType: 'candles',
  compactWatchlist: false,
  reduceMotion: false,
  currency: 'USD',
  showGrid: true,
  showVolume: true,
};

export function applyTheme(preferences: Preferences): void {
  const root = document.documentElement;
  root.style.setProperty('--nova-accent', preferences.accent);
  root.style.setProperty('--nova-up', preferences.upColor);
  root.style.setProperty('--nova-down', preferences.downColor);
  const accent = ACCENTS.find((a) => a.color === preferences.accent);
  if (accent) root.style.setProperty('--nova-cyan', accent.cyan);
}

export function preferencesFromServer(prefs: UserPreferences, current: Preferences): Preferences {
  return {
    ...current,
    accent: prefs.accent && /^#[0-9a-fA-F]{6}$/.test(prefs.accent) ? prefs.accent : current.accent,
    upColor: prefs.upColor && /^#[0-9a-fA-F]{6}$/.test(prefs.upColor) ? prefs.upColor : current.upColor,
    downColor:
      prefs.downColor && /^#[0-9a-fA-F]{6}$/.test(prefs.downColor)
        ? prefs.downColor
        : current.downColor,
    defaultTimeframe: (prefs.defaultTimeframe as Timeframe) || current.defaultTimeframe,
    defaultChartType: (prefs.defaultChartType as ChartType) || current.defaultChartType,
    compactWatchlist: prefs.compactWatchlist ?? current.compactWatchlist,
    reduceMotion: prefs.reduceMotion ?? current.reduceMotion,
    currency: prefs.currency || current.currency,
  };
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      preferences: DEFAULT_PREFERENCES,
      rightPanelOpen: true,
      bottomDockOpen: true,
      dockTab: 'trade',
      searchOpen: false,
      mobilePanel: 'chart',
      recentSymbols: ['BTC/USDT', 'ETH/USDT', 'NVDA'],
      toasts: [],
      authOpen: false,
      authMode: 'login',
      setAuthOpen: (authOpen, authMode) =>
        set((state) => ({ authOpen, authMode: authMode ?? state.authMode })),
      setPreferences: (patch) => {
        const preferences = { ...get().preferences, ...patch };
        applyTheme(preferences);
        set({ preferences });
      },
      hydrateServerPreferences: (prefs) =>
        set({ preferences: preferencesFromServer(prefs, get().preferences) }),
      toggleRightPanel: () => set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),
      setBottomDockOpen: (bottomDockOpen) => set({ bottomDockOpen }),
      toggleBottomDock: () => set((state) => ({ bottomDockOpen: !state.bottomDockOpen })),
      setDockTab: (dockTab) => set({ dockTab, bottomDockOpen: true }),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      setMobilePanel: (mobilePanel) => set({ mobilePanel }),
      addRecentSymbol: (symbol) =>
        set((state) => ({
          recentSymbols: [symbol, ...state.recentSymbols.filter((s) => s !== symbol)].slice(0, 8),
        })),
      toast: (toast) => {
        const id = toast.id ?? `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          toasts: [...state.toasts.slice(-4), { ...toast, id }],
        }));
        window.setTimeout(() => {
          set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
        }, 5200);
        return id;
      },
      dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'nova-ui',
      partialize: (state) => ({
        preferences: state.preferences,
        rightPanelOpen: state.rightPanelOpen,
        bottomDockOpen: state.bottomDockOpen,
        dockTab: state.dockTab,
        recentSymbols: state.recentSymbols,
      }),
    },
  ),
);
