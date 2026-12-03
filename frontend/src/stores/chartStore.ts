import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChartType, Timeframe } from '../types';
import type { IndicatorConfig, IndicatorId } from '../indicators/types';

export type DrawingTool =
  | 'trend'
  | 'horizontal'
  | 'vertical'
  | 'rectangle'
  | 'fib'
  | 'text'
  | 'price';

interface IndicatorState {
  indicators: IndicatorConfig[];
  setEnabled: (id: IndicatorId, enabled: boolean) => void;
  update: (id: IndicatorId, patch: Partial<Omit<IndicatorConfig, 'id'>>) => void;
  resetAll: () => void;
}

const DEFAULTS: IndicatorConfig[] = [
  { id: 'sma', label: 'SMA', enabled: true, color: '#f59e0b', params: { length: 20 } },
  { id: 'ema', label: 'EMA', enabled: false, color: '#22d3ee', params: { length: 50 } },
  { id: 'wma', label: 'WMA', enabled: false, color: '#a78bfa', params: { length: 20 } },
  {
    id: 'bollinger',
    label: 'Bollinger Bands',
    enabled: false,
    color: '#64748b',
    params: { length: 20, stdDev: 2 },
  },
  { id: 'volume', label: 'Volume', enabled: true, color: '#475569', params: {} },
  { id: 'volumeSma', label: 'Volume SMA', enabled: false, color: '#f59e0b', params: { length: 20 } },
  { id: 'rsi', label: 'RSI', enabled: false, color: '#8b5cf6', params: { length: 14 } },
  {
    id: 'macd',
    label: 'MACD',
    enabled: false,
    color: '#22d3ee',
    params: { fast: 12, slow: 26, signal: 9 },
  },
  {
    id: 'stoch',
    label: 'Stochastic',
    enabled: false,
    color: '#22d3ee',
    params: { k: 14, d: 3, smooth: 3 },
  },
  { id: 'atr', label: 'ATR', enabled: false, color: '#f43f5e', params: { length: 14 } },
];

export const useIndicatorStore = create<IndicatorState>()(
  persist(
    (set) => ({
      indicators: DEFAULTS,
      setEnabled: (id, enabled) =>
        set((state) => ({
          indicators: state.indicators.map((ind) => (ind.id === id ? { ...ind, enabled } : ind)),
        })),
      update: (id, patch) =>
        set((state) => ({
          indicators: state.indicators.map((ind) => (ind.id === id ? { ...ind, ...patch } : ind)),
        })),
      resetAll: () => set({ indicators: DEFAULTS }),
    }),
    { name: 'nova-indicators' },
  ),
);

export type ActiveTool = DrawingTool | 'select' | null;

interface DrawingState {
  drawings: Record<string, import('../types').Drawing[]>;
  activeTool: ActiveTool;
  visible: boolean;
  color: string;
  setTool: (tool: ActiveTool) => void;
  setVisible: (visible: boolean) => void;
  setColor: (color: string) => void;
  add: (drawing: import('../types').Drawing) => void;
  remove: (symbol: string, id: string) => void;
  clear: (symbol: string) => void;
  replaceAll: (symbol: string, drawings: import('../types').Drawing[]) => void;
}

export const useDrawingStore = create<DrawingState>()(
  persist(
    (set) => ({
      drawings: {},
      activeTool: null,
      visible: true,
      color: '#8B5CF6',
      setTool: (activeTool) => set({ activeTool }),
      setVisible: (visible) => set({ visible }),
      setColor: (color) => set({ color }),
      add: (drawing) =>
        set((state) => ({
          drawings: {
            ...state.drawings,
            [drawing.symbol]: [...(state.drawings[drawing.symbol] ?? []), drawing],
          },
        })),
      remove: (symbol, id) =>
        set((state) => ({
          drawings: {
            ...state.drawings,
            [symbol]: (state.drawings[symbol] ?? []).filter((d) => d.id !== id),
          },
        })),
      clear: (symbol) => set((state) => ({ drawings: { ...state.drawings, [symbol]: [] } })),
      replaceAll: (symbol, drawings) =>
        set((state) => ({ drawings: { ...state.drawings, [symbol]: drawings } })),
    }),
    {
      name: 'nova-drawings',
      partialize: (state) => ({ drawings: state.drawings }),
    },
  ),
);

interface ChartViewState {
  fullscreen: boolean;
  setFullscreen: (fullscreen: boolean) => void;
}

export const useChartViewStore = create<ChartViewState>((set) => ({
  fullscreen: false,
  setFullscreen: (fullscreen) => set({ fullscreen }),
}));

export type { IndicatorId, IndicatorConfig, Timeframe, ChartType };
