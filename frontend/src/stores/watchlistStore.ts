import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Watchlist } from '../types';
import { DEFAULT_WATCHLIST } from '../lib/catalog';
import { api } from '../services/api';
import { uid } from '../lib/utils';

interface LocalWatchlist {
  id: string;
  name: string;
  items: { id: string; symbol: string }[];
}

interface WatchlistState {
  lists: LocalWatchlist[];
  activeId: string;
  remote: boolean;
  syncing: boolean;
  loadRemote: () => Promise<void>;
  resetGuest: () => void;
  setActive: (id: string) => void;
  addSymbol: (symbol: string) => Promise<void>;
  removeSymbol: (symbol: string) => Promise<void>;
  moveSymbol: (symbol: string, direction: -1 | 1) => Promise<void>;
  createList: (name: string, symbols?: string[]) => Promise<void>;
  renameList: (id: string, name: string) => Promise<void>;
  deleteList: (id: string) => Promise<void>;
  activeList: () => LocalWatchlist | undefined;
  hasSymbol: (symbol: string) => boolean;
}

const guestList: LocalWatchlist = {
  id: 'guest-core',
  name: 'Core Watchlist',
  items: DEFAULT_WATCHLIST.map((symbol) => ({ id: uid('item'), symbol })),
};

function fromRemote(list: Watchlist): LocalWatchlist {
  return {
    id: list.id,
    name: list.name,
    items: [...list.items]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => ({ id: item.id, symbol: item.symbol })),
  };
}

function isAuthed(): boolean {
  return Boolean(localStorage.getItem('nova.token'));
}

export const useWatchlistStore = create<WatchlistState>()(
  persist(
    (set, get) => ({
      lists: [guestList],
      activeId: guestList.id,
      remote: false,
      syncing: false,

      loadRemote: async () => {
        if (!isAuthed()) return;
        set({ syncing: true });
        try {
          const { watchlists } = await api.watchlists.list();
          const lists = watchlists.map(fromRemote);
          if (!lists.length) {
            const { watchlist } = await api.watchlists.create('Core Watchlist', DEFAULT_WATCHLIST);
            set({
              lists: [fromRemote(watchlist)],
              activeId: watchlist.id,
              remote: true,
              syncing: false,
            });
            return;
          }
          set((state) => ({
            lists,
            activeId: lists.some((l) => l.id === state.activeId) ? state.activeId : lists[0].id,
            remote: true,
            syncing: false,
          }));
        } catch {
          set({ syncing: false });
        }
      },

      resetGuest: () => {
        set({ lists: [guestList], activeId: guestList.id, remote: false });
      },

      setActive: (id) => set({ activeId: id }),

      addSymbol: async (symbol) => {
        const state = get();
        const list = state.lists.find((l) => l.id === state.activeId);
        if (!list || list.items.some((item) => item.symbol === symbol)) return;
        const nextItems = [...list.items, { id: uid('item'), symbol }];
        set({
          lists: state.lists.map((l) => (l.id === state.activeId ? { ...l, items: nextItems } : l)),
        });
        if (state.remote && isAuthed()) {
          try {
            await api.watchlists.update(state.activeId, { symbols: nextItems.map((i) => i.symbol) });
          } catch {
            /* local state remains usable */
          }
        }
      },

      removeSymbol: async (symbol) => {
        const state = get();
        const list = state.lists.find((l) => l.id === state.activeId);
        if (!list) return;
        const nextItems = list.items.filter((item) => item.symbol !== symbol);
        set({
          lists: state.lists.map((l) => (l.id === state.activeId ? { ...l, items: nextItems } : l)),
        });
        if (state.remote && isAuthed()) {
          try {
            await api.watchlists.update(state.activeId, { symbols: nextItems.map((i) => i.symbol) });
          } catch {
            /* ignore */
          }
        }
      },

      moveSymbol: async (symbol, direction) => {
        const state = get();
        const list = state.lists.find((l) => l.id === state.activeId);
        if (!list) return;
        const index = list.items.findIndex((i) => i.symbol === symbol);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= list.items.length) return;
        const nextItems = [...list.items];
        [nextItems[index], nextItems[target]] = [nextItems[target], nextItems[index]];
        set({
          lists: state.lists.map((l) => (l.id === state.activeId ? { ...l, items: nextItems } : l)),
        });
        if (state.remote && isAuthed()) {
          try {
            await api.watchlists.update(state.activeId, { symbols: nextItems.map((i) => i.symbol) });
          } catch {
            /* ignore */
          }
        }
      },

      createList: async (name, symbols = []) => {
        if (get().remote && isAuthed()) {
          try {
            const { watchlist } = await api.watchlists.create(name, symbols);
            set((state) => ({
              lists: [...state.lists, fromRemote(watchlist)],
              activeId: watchlist.id,
            }));
            return;
          } catch {
            /* fall through to local */
          }
        }
        const list: LocalWatchlist = {
          id: uid('list'),
          name,
          items: symbols.map((symbol) => ({ id: uid('item'), symbol })),
        };
        set((state) => ({ lists: [...state.lists, list], activeId: list.id }));
      },

      renameList: async (id, name) => {
        set((state) => ({
          lists: state.lists.map((l) => (l.id === id ? { ...l, name } : l)),
        }));
        if (get().remote && isAuthed()) {
          try {
            await api.watchlists.update(id, { name });
          } catch {
            /* ignore */
          }
        }
      },

      deleteList: async (id) => {
        const state = get();
        if (state.lists.length <= 1) return;
        const lists = state.lists.filter((l) => l.id !== id);
        set({
          lists,
          activeId: state.activeId === id ? lists[0].id : state.activeId,
        });
        if (state.remote && isAuthed()) {
          try {
            await api.watchlists.remove(id);
          } catch {
            /* ignore */
          }
        }
      },

      activeList: () => get().lists.find((l) => l.id === get().activeId) ?? get().lists[0],

      hasSymbol: (symbol) =>
        Boolean(get().activeList()?.items.some((item) => item.symbol === symbol)),
    }),
    {
      name: 'nova-watchlists',
      partialize: (state) => ({ lists: state.lists, activeId: state.activeId, remote: state.remote }),
    },
  ),
);
