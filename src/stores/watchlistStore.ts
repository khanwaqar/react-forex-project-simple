import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CurrencyPair } from '../types/currency'

interface WatchlistState {
  pairs: CurrencyPair[]
  recentPairs: CurrencyPair[]
  togglePair: (pair: CurrencyPair) => void
  rememberPair: (pair: CurrencyPair) => void
  reorder: (pairs: CurrencyPair[]) => void
  removePair: (pair: CurrencyPair) => void
  reset: () => void
}

const key = (pair: CurrencyPair) => `${pair.base}/${pair.quote}`
const defaults: CurrencyPair[] = [
  { base: 'USD', quote: 'PKR' },
  { base: 'EUR', quote: 'PKR' },
  { base: 'GBP', quote: 'PKR' },
  { base: 'SAR', quote: 'PKR' },
  { base: 'AED', quote: 'PKR' },
]

export const useWatchlistStore = create<WatchlistState>()(
  persist(
    (set) => ({
      pairs: defaults,
      recentPairs: [],
      togglePair: (pair) =>
        set((state) =>
          state.pairs.some((item) => key(item) === key(pair))
            ? { pairs: state.pairs.filter((item) => key(item) !== key(pair)) }
            : { pairs: [...state.pairs, pair] },
        ),
      rememberPair: (pair) =>
        set((state) => ({
          recentPairs: [pair, ...state.recentPairs.filter((item) => key(item) !== key(pair))].slice(0, 8),
        })),
      reorder: (pairs) => set({ pairs }),
      removePair: (pair) =>
        set((state) => ({ pairs: state.pairs.filter((item) => key(item) !== key(pair)) })),
      reset: () => set({ pairs: defaults, recentPairs: [] }),
    }),
    {
      name: 'forexpulse-watchlist-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ pairs: state.pairs, recentPairs: state.recentPairs }),
      migrate: (persisted) => {
        const previous = persisted as { pairs?: CurrencyPair[]; recentPairs?: CurrencyPair[] }
        const valid = (pairs: CurrencyPair[] | undefined) =>
          (Array.isArray(pairs) ? pairs : []).filter(
            (pair) => /^[A-Z]{3}$/.test(pair.base) && /^[A-Z]{3}$/.test(pair.quote),
          )
        return {
          pairs: valid(previous?.pairs).length ? valid(previous.pairs) : defaults,
          recentPairs: valid(previous?.recentPairs).slice(0, 8),
        }
      },
    },
  ),
)
