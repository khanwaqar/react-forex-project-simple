import { z } from 'zod'
import { clearAllLocalData, listLocalRecords, putLocalRecord } from './localDb'
import type { LocalRecord, LocalStore } from './localDb'
import type {
  LocalBackup,
  TravelTrip,
  Holding,
  SavedCalculation,
  RemittanceQuoteRecord,
  FreelanceScenario,
} from '../../types/finance'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWatchlistStore } from '../../stores/watchlistStore'
import { useAlertsStore } from '../../stores/alertsStore'
import { decimal } from '../../utils/money/decimal'

const id = z.string().min(1).max(100)
const amount = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:\d+(?:\.\d*)?|\.\d+)$/, 'Expected a non-negative decimal value.')
const positiveAmount = amount.refine((value) => decimal(value).gt(0), 'Expected a positive decimal value.')
const percentage = amount.refine((value) => decimal(value).lte(100), 'Expected a percentage from 0 to 100.')
const expenseSchema = z.object({
  id,
  category: z.string().max(80),
  description: z.string().max(500),
  amount,
  currency: z.string().length(3),
  planned: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const tripSchema = z.object({
  id,
  name: z.string().min(1).max(120),
  destination: z.string().max(120),
  homeCurrency: z.string().length(3),
  destinationCurrency: z.string().length(3),
  budget: amount,
  exchangeRate: positiveAmount,
  rateSource: z.string().max(150).optional(),
  rateDate: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  expenses: z.array(expenseSchema).max(2000),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const holdingSchema = z.object({
  id,
  currency: z.string().length(3),
  amount,
  acquisitionDate: z.string(),
  acquisitionRate: positiveAmount,
  homeCurrency: z.string().length(3),
  notes: z.string().max(1000),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const calculationSchema = z.object({
  id,
  category: z.enum(['freelance', 'remittance', 'invoice', 'landed-cost', 'pricing', 'conversion']),
  title: z.string().max(150),
  values: z.record(z.string(), z.string().max(500)),
  createdAt: z.string(),
})
const quoteSchema = z.object({
  id,
  providerLabel: z.string().max(120),
  sendingAmount: amount,
  sendingCurrency: z.string().length(3),
  receivingCurrency: z.string().length(3),
  quotedRate: positiveAmount,
  percentageFee: percentage,
  fixedFee: amount,
  feeMode: z.enum(['deduct', 'add']),
  receivingFee: amount,
  createdAt: z.string(),
})
const scenarioSchema = z.object({
  id,
  name: z.string().min(1).max(120),
  values: z.record(z.string(), z.string().max(500)),
  createdAt: z.string(),
})
const pairSchema = z.object({ base: z.string().length(3), quote: z.string().length(3) })
const watchSchema = z.object({
  id,
  pair: pairSchema,
  threshold: positiveAmount,
  condition: z.enum(['above', 'below']),
  enabled: z.boolean(),
  createdAt: z.string(),
  lastTriggeredAt: z.string().optional(),
  lastTriggeredObservation: z.string().optional(),
})
const watchEventSchema = z.object({
  id,
  watchId: id,
  pair: pairSchema,
  threshold: amount,
  observedRate: amount,
  rateDate: z.string(),
  triggeredAt: z.string(),
})
const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  baseCurrency: z.string().length(3),
  quoteCurrency: z.string().length(3),
  homeCurrency: z.string().length(3),
  defaultAmount: amount,
  multiCurrencyQuotes: z.array(z.string().length(3)).max(5),
  numberLocale: z.string().max(40),
  showCurrencyCode: z.boolean(),
  browserNotifications: z.boolean(),
})
const backupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  settings: settingsSchema,
  watchlist: z.object({ pairs: z.array(pairSchema).max(500), recentPairs: z.array(pairSchema).max(100) }),
  rateWatches: z.object({
    watches: z.array(watchSchema).max(500),
    history: z.array(watchEventSchema).max(5000),
  }),
  trips: z.array(tripSchema).max(100),
  holdings: z.array(holdingSchema).max(2000),
  calculations: z.array(calculationSchema).max(5000),
  remittanceQuotes: z.array(quoteSchema).max(2000),
  freelanceScenarios: z.array(scenarioSchema).max(500),
})

export type ValidatedBackup = z.infer<typeof backupSchema>

export async function exportLocalBackup(): Promise<ValidatedBackup> {
  const settings = useSettingsStore.getState()
  const watchlist = useWatchlistStore.getState()
  const watches = useAlertsStore.getState()
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      theme: settings.theme,
      baseCurrency: settings.baseCurrency,
      quoteCurrency: settings.quoteCurrency,
      homeCurrency: settings.homeCurrency,
      defaultAmount: settings.defaultAmount,
      multiCurrencyQuotes: settings.multiCurrencyQuotes,
      numberLocale: settings.numberLocale,
      showCurrencyCode: settings.showCurrencyCode,
      browserNotifications: settings.browserNotifications,
    },
    watchlist: { pairs: watchlist.pairs, recentPairs: watchlist.recentPairs },
    rateWatches: { watches: watches.watches, history: watches.history },
    trips: await listLocalRecords<TravelTrip>('trips'),
    holdings: await listLocalRecords<Holding>('holdings'),
    calculations: await listLocalRecords<SavedCalculation>('calculations'),
    remittanceQuotes: await listLocalRecords<RemittanceQuoteRecord>('remittanceQuotes'),
    freelanceScenarios: await listLocalRecords<FreelanceScenario>('freelanceScenarios'),
  }
}

export async function parseBackupFile(file: File): Promise<ValidatedBackup> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Backup files must be smaller than 5 MB.')
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text()) as unknown
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  return backupSchema.parse(parsed)
}

function toLocalRecord<T>(rows: T[]): Array<LocalRecord> {
  return rows as Array<LocalRecord>
}

export async function restoreBackup(backup: LocalBackup, replaceExisting: boolean): Promise<void> {
  const validated = backupSchema.parse(backup)
  if (replaceExisting) await clearAllLocalData()
  useSettingsStore.getState().update(validated.settings)
  const existingPairs = replaceExisting ? [] : useWatchlistStore.getState().pairs
  const existingRecent = replaceExisting ? [] : useWatchlistStore.getState().recentPairs
  useWatchlistStore.setState({
    pairs: [
      ...existingPairs,
      ...validated.watchlist.pairs.filter(
        (pair) => !existingPairs.some((item) => item.base === pair.base && item.quote === pair.quote),
      ),
    ],
    recentPairs: [...validated.watchlist.recentPairs, ...existingRecent].slice(0, 100),
  })
  const existingWatches = replaceExisting ? [] : useAlertsStore.getState().watches
  const existingHistory = replaceExisting ? [] : useAlertsStore.getState().history
  useAlertsStore.setState({
    watches: [
      ...existingWatches,
      ...validated.rateWatches.watches.filter(
        (watch) => !existingWatches.some((item) => item.id === watch.id),
      ),
    ],
    history: [...validated.rateWatches.history, ...existingHistory].slice(0, 1000),
  })
  const groups: Array<[LocalStore, Array<LocalRecord>]> = [
    ['trips', toLocalRecord(validated.trips)],
    ['holdings', toLocalRecord(validated.holdings)],
    ['calculations', toLocalRecord(validated.calculations)],
    ['remittanceQuotes', toLocalRecord(validated.remittanceQuotes)],
    ['freelanceScenarios', toLocalRecord(validated.freelanceScenarios)],
  ]
  for (const [store, records] of groups) {
    for (const record of records) await putLocalRecord(store, record)
  }
}

export function validateImportData(value: unknown): ValidatedBackup {
  return backupSchema.parse(value)
}
