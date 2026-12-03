import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PriceAlert } from '../types';
import { uid } from '../lib/utils';

interface AlertState {
  alerts: PriceAlert[];
  add: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'enabled'>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  markTriggered: (id: string) => void;
  clearTriggered: () => void;
}

export const useAlertStore = create<AlertState>()(
  persist(
    (set) => ({
      alerts: [],
      add: (alert) =>
        set((state) => ({
          alerts: [
            {
              ...alert,
              id: uid('alert'),
              createdAt: new Date().toISOString(),
              enabled: true,
            },
            ...state.alerts,
          ].slice(0, 60),
        })),
      remove: (id) => set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) })),
      toggle: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, enabled: !a.enabled, triggeredAt: undefined } : a,
          ),
        })),
      markTriggered: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, triggeredAt: new Date().toISOString(), enabled: false } : a,
          ),
        })),
      clearTriggered: () =>
        set((state) => ({ alerts: state.alerts.filter((a) => !a.triggeredAt) })),
    }),
    { name: 'nova-alerts' },
  ),
);
