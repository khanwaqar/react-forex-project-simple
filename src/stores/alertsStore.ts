import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CurrencyWatch, WatchAlertEvent } from '../types/currency'

interface AlertsState {
  watches: CurrencyWatch[]
  history: WatchAlertEvent[]
  addWatch: (watch: CurrencyWatch) => void
  removeWatch: (id: string) => void
  toggleWatch: (id: string) => void
  markTriggered: (id: string, event: WatchAlertEvent) => void
  clearHistory: () => void
  reset: () => void
}

export const useAlertsStore = create<AlertsState>()(
  persist(
    (set) => ({
      watches: [],
      history: [],
      addWatch: (watch) => set((state) => ({ watches: [...state.watches, watch] })),
      removeWatch: (id) => set((state) => ({ watches: state.watches.filter((watch) => watch.id !== id) })),
      toggleWatch: (id) =>
        set((state) => ({
          watches: state.watches.map((watch) =>
            watch.id === id ? { ...watch, enabled: !watch.enabled } : watch,
          ),
        })),
      markTriggered: (id, event) =>
        set((state) => ({
          watches: state.watches.map((watch) =>
            watch.id === id
              ? {
                  ...watch,
                  lastTriggeredAt: event.triggeredAt,
                  lastTriggeredObservation: `${event.rateDate}:${event.observedRate}`,
                }
              : watch,
          ),
          history: [event, ...state.history].slice(0, 100),
        })),
      clearHistory: () => set({ history: [] }),
      reset: () => set({ watches: [], history: [] }),
    }),
    {
      name: 'forexpulse-watches-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ watches: state.watches, history: state.history }),
      migrate: (persisted) => {
        const previous = persisted as { watches?: CurrencyWatch[]; history?: WatchAlertEvent[] }
        const watches = Array.isArray(previous?.watches)
          ? previous.watches.filter(
              (watch) =>
                /^[A-Z]{3}$/.test(watch.pair.base) &&
                /^[A-Z]{3}$/.test(watch.pair.quote) &&
                Boolean(watch.id),
            )
          : []
        return { watches, history: Array.isArray(previous?.history) ? previous.history.slice(0, 100) : [] }
      },
    },
  ),
)
