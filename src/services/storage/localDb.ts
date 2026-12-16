import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type {
  FreelanceScenario,
  Holding,
  RemittanceQuoteRecord,
  SavedCalculation,
  TravelTrip,
} from '../../types/finance'

interface ForexPulseDB extends DBSchema {
  trips: { key: string; value: TravelTrip }
  holdings: { key: string; value: Holding }
  calculations: { key: string; value: SavedCalculation }
  remittanceQuotes: { key: string; value: RemittanceQuoteRecord }
  freelanceScenarios: { key: string; value: FreelanceScenario }
}

let databasePromise: Promise<IDBPDatabase<ForexPulseDB>> | undefined

function database(): Promise<IDBPDatabase<ForexPulseDB>> {
  databasePromise ??= openDB<ForexPulseDB>('forexpulse-local-data', 1, {
    upgrade(db) {
      db.createObjectStore('trips', { keyPath: 'id' })
      db.createObjectStore('holdings', { keyPath: 'id' })
      db.createObjectStore('calculations', { keyPath: 'id' })
      db.createObjectStore('remittanceQuotes', { keyPath: 'id' })
      db.createObjectStore('freelanceScenarios', { keyPath: 'id' })
    },
  })
  return databasePromise
}

export type LocalStore = 'trips' | 'holdings' | 'calculations' | 'remittanceQuotes' | 'freelanceScenarios'
export type LocalRecord = TravelTrip | Holding | SavedCalculation | RemittanceQuoteRecord | FreelanceScenario

export async function listLocalRecords<T extends LocalRecord>(store: LocalStore): Promise<T[]> {
  return (await database()).getAll(store) as Promise<T[]>
}

export async function putLocalRecord<T extends LocalRecord>(store: LocalStore, record: T): Promise<void> {
  await (await database()).put(store, record as never)
}

export async function deleteLocalRecord(store: LocalStore, id: string): Promise<void> {
  await (await database()).delete(store, id)
}

export async function clearLocalStore(store: LocalStore): Promise<void> {
  await (await database()).clear(store)
}

export async function clearAllLocalData(): Promise<void> {
  const db = await database()
  const transaction = db.transaction(
    ['trips', 'holdings', 'calculations', 'remittanceQuotes', 'freelanceScenarios'],
    'readwrite',
  )
  await Promise.all([
    transaction.objectStore('trips').clear(),
    transaction.objectStore('holdings').clear(),
    transaction.objectStore('calculations').clear(),
    transaction.objectStore('remittanceQuotes').clear(),
    transaction.objectStore('freelanceScenarios').clear(),
    transaction.done,
  ])
}
