import { beforeEach, describe, expect, it } from 'vitest'
import { clearAllLocalData, listLocalRecords, putLocalRecord } from './localDb'
import { restoreBackup, validateImportData } from './backup'
import type { Holding, LocalBackup, TravelTrip } from '../../types/finance'

beforeEach(async () => {
  await clearAllLocalData()
})

const trip: TravelTrip = {
  id: 'trip-1',
  name: 'Lahore visit',
  destination: 'Lahore',
  homeCurrency: 'PKR',
  destinationCurrency: 'PKR',
  budget: '50000',
  exchangeRate: '1',
  rateSource: 'manual',
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  expenses: [
    {
      id: 'expense-1',
      category: 'Food',
      description: 'Dinner',
      amount: '1500',
      currency: 'PKR',
      planned: false,
      createdAt: '2026-12-01T12:00:00Z',
      updatedAt: '2026-12-01T12:00:00Z',
    },
  ],
  createdAt: '2026-11-30T12:00:00Z',
  updatedAt: '2026-11-30T12:00:00Z',
}

const holding: Holding = {
  id: 'holding-1',
  currency: 'USD',
  amount: '100',
  acquisitionDate: '2026-10-01',
  acquisitionRate: '280',
  homeCurrency: 'PKR',
  notes: 'Cash reserve',
  createdAt: '2026-10-01T12:00:00Z',
  updatedAt: '2026-10-01T12:00:00Z',
}

const backup: LocalBackup = {
  schemaVersion: 1,
  exportedAt: '2026-12-16T12:00:00Z',
  settings: {
    theme: 'dark',
    baseCurrency: 'USD',
    quoteCurrency: 'PKR',
    homeCurrency: 'PKR',
    defaultAmount: '100',
    multiCurrencyQuotes: ['PKR', 'EUR'],
    numberLocale: 'en-PK',
    showCurrencyCode: true,
    browserNotifications: false,
  },
  watchlist: { pairs: [{ base: 'USD', quote: 'PKR' }], recentPairs: [] },
  rateWatches: { watches: [], history: [] },
  trips: [trip],
  holdings: [holding],
  calculations: [],
  remittanceQuotes: [],
  freelanceScenarios: [],
}

describe('IndexedDB local records and versioned backup validation', () => {
  it('stores, lists and deletes records locally', async () => {
    await putLocalRecord('trips', trip)
    await putLocalRecord('holdings', holding)
    expect(await listLocalRecords<TravelTrip>('trips')).toEqual([trip])
    expect(await listLocalRecords<Holding>('holdings')).toEqual([holding])
    await clearAllLocalData()
    expect(await listLocalRecords<TravelTrip>('trips')).toEqual([])
  })

  it('rejects malformed or oversized imported backup content', () => {
    expect(() => validateImportData({ ...backup, schemaVersion: 9 })).toThrow()
    expect(() =>
      validateImportData({
        ...backup,
        trips: [{ ...trip, expenses: [{ ...trip.expenses[0], amount: {} }] }],
      }),
    ).toThrow()
  })

  it('restores validated travel and holding records into the local stores', async () => {
    validateImportData(backup)
    await restoreBackup(backup, true)
    expect(await listLocalRecords<TravelTrip>('trips')).toEqual([trip])
    expect(await listLocalRecords<Holding>('holdings')).toEqual([holding])
  })
})
