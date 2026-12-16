export interface CurrencyMeta {
  code: string
  name: string
  symbol: string | null
  type: 'currency' | 'crypto' | 'metal' | 'other'
  numericCode: string | null
  firstDate: string | null
  lastDate: string | null
  providers: string[]
}

export type RateType = 'blended-reference' | 'provider-reference' | 'manual' | 'identity'

export interface RateObservation {
  base: string
  quote: string
  rate: string
  date: string
  source: string
  sourceKey?: string
  type: RateType
  fetchedAt: string
  stale?: boolean
}

export interface RateMap {
  base: string
  rates: Record<string, string>
  rateDates: Record<string, string>
  date: string
  source: string
  type: RateType
  fetchedAt: string
  stale?: boolean
}

export interface RateHistoryPoint {
  date: string
  rate: string
}

export interface CurrencyPair {
  base: string
  quote: string
}

export interface CurrencyWatch {
  id: string
  pair: CurrencyPair
  threshold: string
  condition: 'above' | 'below'
  enabled: boolean
  createdAt: string
  lastTriggeredAt?: string
  lastTriggeredObservation?: string
}

export interface WatchAlertEvent {
  id: string
  watchId: string
  pair: CurrencyPair
  threshold: string
  observedRate: string
  rateDate: string
  triggeredAt: string
}

export type ThemePreference = 'system' | 'light' | 'dark'

export interface UserSettings {
  theme: ThemePreference
  baseCurrency: string
  quoteCurrency: string
  homeCurrency: string
  defaultAmount: string
  multiCurrencyQuotes: string[]
  numberLocale: string
  showCurrencyCode: boolean
  browserNotifications: boolean
}
