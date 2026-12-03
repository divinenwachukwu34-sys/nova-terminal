import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserPreferences } from '../types';
import { api, ApiError } from '../services/api';
import { useWatchlistStore } from './watchlistStore';
import { usePaperStore } from './paperStore';

interface AuthState {
  token: string | null;
  user: User | null;
  status: 'idle' | 'loading' | 'authenticated' | 'guest';
  error: string | null;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  updateName: (name: string) => Promise<void>;
  updatePreferences: (prefs: UserPreferences) => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      status: 'idle',
      error: null,
      bootstrap: async () => {
        const token = localStorage.getItem('nova.token');
        if (!token) {
          set({ status: 'guest', token: null, user: null });
          return;
        }
        set({ status: 'loading', token });
        try {
          const { user } = await api.auth.me();
          set({ user, status: 'authenticated', error: null });
          await useWatchlistStore.getState().loadRemote();
          await usePaperStore.getState().load();
        } catch {
          localStorage.removeItem('nova.token');
          set({ token: null, user: null, status: 'guest' });
        }
      },
      login: async (email, password) => {
        set({ status: 'loading', error: null });
        try {
          const { token, user } = await api.auth.login(email, password);
          localStorage.setItem('nova.token', token);
          set({ token, user, status: 'authenticated' });
          await useWatchlistStore.getState().loadRemote();
          await usePaperStore.getState().load();
          return user;
        } catch (error) {
          const message = error instanceof ApiError ? error.message : 'Unable to sign in.';
          set({ status: 'guest', error: message });
          throw error;
        }
      },
      register: async (name, email, password) => {
        set({ status: 'loading', error: null });
        try {
          const { token, user } = await api.auth.register(name, email, password);
          localStorage.setItem('nova.token', token);
          set({ token, user, status: 'authenticated' });
          await useWatchlistStore.getState().loadRemote();
          await usePaperStore.getState().load();
          return user;
        } catch (error) {
          const message = error instanceof ApiError ? error.message : 'Unable to create account.';
          set({ status: 'guest', error: message });
          throw error;
        }
      },
      logout: () => {
        localStorage.removeItem('nova.token');
        set({ token: null, user: null, status: 'guest', error: null });
        useWatchlistStore.getState().resetGuest();
        usePaperStore.getState().clear();
      },
      updateName: async (name) => {
        const { user } = await api.auth.update({ name });
        set({ user });
      },
      updatePreferences: async (preferences) => {
        const current = get().user;
        if (!current) return;
        const merged = { ...current.preferences, ...preferences };
        set({ user: { ...current, preferences: merged } });
        try {
          const { user } = await api.auth.update({ preferences: merged });
          set({ user });
        } catch {
          // Non-blocking: local preferences remain applied.
        }
      },
      refreshUser: async () => {
        if (!get().token) return;
        const { user } = await api.auth.me();
        set({ user });
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'nova-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    },
  ),
);
