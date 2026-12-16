import type { CurrencyPair, CurrencyWatch, UserSettings, WatchAlertEvent } from './currency'

export interface TravelExpense {
  id: string
  category: string
  description: string
  amount: string
  currency: string
  planned: boolean
  createdAt: string
  updatedAt: string
}

export interface TravelTrip {
  id: string
  name: string
  destination: string
  homeCurrency: string
  destinationCurrency: string
  budget: string
  exchangeRate: string
  rateSource?: string
  rateDate?: string
  startDate?: string
  endDate?: string
  expenses: TravelExpense[]
  createdAt: string
  updatedAt: string
}

export interface FreelanceScenario {
  id: string
  name: string
  values: Record<string, string>
  createdAt: string
}

export interface RemittanceQuoteRecord {
  id: string
  providerLabel: string
  sendingAmount: string
  sendingCurrency: string
  receivingCurrency: string
  quotedRate: string
  percentageFee: string
  fixedFee: string
  feeMode: 'deduct' | 'add'
  receivingFee: string
  createdAt: string
}

export interface Holding {
  id: string
  currency: string
  amount: string
  acquisitionDate: string
  acquisitionRate: string
  homeCurrency: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface SavedCalculation {
  id: string
  category: 'freelance' | 'remittance' | 'invoice' | 'landed-cost' | 'pricing' | 'conversion'
  title: string
  values: Record<string, string>
  createdAt: string
}

export interface LocalBackup {
  schemaVersion: 1
  exportedAt: string
  settings: UserSettings
  watchlist: { pairs: CurrencyPair[]; recentPairs: CurrencyPair[] }
  rateWatches: { watches: CurrencyWatch[]; history: WatchAlertEvent[] }
  trips: TravelTrip[]
  holdings: Holding[]
  calculations: SavedCalculation[]
  remittanceQuotes: RemittanceQuoteRecord[]
  freelanceScenarios: FreelanceScenario[]
}
