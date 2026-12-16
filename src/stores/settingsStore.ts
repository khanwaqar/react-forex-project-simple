import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { UserSettings } from '../types/currency'

interface SettingsState extends UserSettings {
  update: (patch: Partial<UserSettings>) => void
  reset: () => void
}

const defaults: UserSettings = {
  theme: 'system',
  baseCurrency: 'USD',
  quoteCurrency: 'PKR',
  homeCurrency: 'PKR',
  defaultAmount: '100',
  multiCurrencyQuotes: ['PKR', 'EUR', 'GBP', 'AED'],
  numberLocale: 'en-PK',
  showCurrencyCode: true,
  browserNotifications: false,
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      update: (patch) => set(patch),
      reset: () => set(defaults),
    }),
    {
      name: 'forexpulse-settings-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        baseCurrency: state.baseCurrency,
        quoteCurrency: state.quoteCurrency,
        homeCurrency: state.homeCurrency,
        defaultAmount: state.defaultAmount,
        multiCurrencyQuotes: state.multiCurrencyQuotes,
        numberLocale: state.numberLocale,
        showCurrencyCode: state.showCurrencyCode,
        browserNotifications: state.browserNotifications,
      }),
      migrate: (persisted) => ({ ...defaults, ...(persisted as Partial<UserSettings>) }),
    },
  ),
)
