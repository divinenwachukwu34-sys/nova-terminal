import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PaperSnapshot } from '../types';
import { api, ApiError } from '../services/api';

interface PlaceOrderInput {
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  quantity: number;
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}

interface PaperState {
  snapshot: PaperSnapshot | null;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  load: () => Promise<void>;
  sync: () => Promise<void>;
  place: (input: PlaceOrderInput) => Promise<void>;
  close: (id: string) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  update: (id: string, patch: { stopLoss?: number | null; takeProfit?: number | null }) => Promise<void>;
  reset: () => Promise<void>;
  clear: () => void;
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Request failed. Please try again.';
}

export const usePaperStore = create<PaperState>((set, get) => ({
  snapshot: null,
  loading: false,
  syncing: false,
  error: null,

  load: async () => {
    if (!localStorage.getItem('nova.token')) return;
    set({ loading: true, error: null });
    try {
      const snapshot = await api.paper.get();
      set({ snapshot, loading: false });
    } catch (error) {
      set({ loading: false, error: messageOf(error) });
    }
  },

  sync: async () => {
    if (!localStorage.getItem('nova.token')) return;
    if (get().syncing) return;
    set({ syncing: true });
    try {
      const snapshot = await api.paper.sync();
      set({ snapshot, syncing: false, error: null });
    } catch (error) {
      set({ syncing: false, error: messageOf(error) });
    }
  },

  place: async (input) => {
    const { snapshot } = await api.paper.place(input);
    set({ snapshot, error: null });
  },

  close: async (id) => {
    const snapshot = await api.paper.close(id);
    set({ snapshot, error: null });
  },

  cancel: async (id) => {
    const snapshot = await api.paper.cancel(id);
    set({ snapshot, error: null });
  },

  update: async (id, patch) => {
    const snapshot = await api.paper.update(id, patch);
    set({ snapshot, error: null });
  },

  reset: async () => {
    const snapshot = await api.paper.reset();
    set({ snapshot, error: null });
  },

  clear: () => set({ snapshot: null, error: null, loading: false, syncing: false }),
}));
