import { currenciesSchema, rateRowSchema, rateRowsSchema, type CurrencyRow } from '../api/schemas'
import type { CurrencyMeta, RateHistoryPoint, RateMap, RateObservation, RateType } from '../../types/currency'

const API_BASE = import.meta.env.VITE_RATE_API_BASE || 'https://api.frankfurter.dev/v2'
const TIMEOUT_MS = 15_000

export class RateProviderError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'RateProviderError'
  }
}

function normalizeCurrency(row: CurrencyRow): CurrencyMeta {
  const currencyType =
    row.type === 'currency' || row.type === 'crypto' || row.type === 'metal' ? row.type : 'other'
  return {
    code: row.iso_code,
    name: row.name,
    symbol: row.symbol ?? null,
    type: currencyType,
    numericCode: row.iso_numeric ?? null,
    firstDate: row.start_date ?? null,
    lastDate: row.end_date ?? null,
    providers: row.providers ?? [],
  }
}

async function fetchJson(url: URL, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  let response: Response
  try {
    response = await fetch(url, { signal: requestSignal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (signal?.aborted) throw error
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new RateProviderError('Rate data took too long to load. Try again shortly.')
    }
    throw new RateProviderError('Rate data is temporarily unavailable. Check your connection and retry.')
  }

  if (!response.ok) {
    if (response.status === 429)
      throw new RateProviderError('The rate service is busy. Wait a moment and try again.', 429)
    if (response.status === 404 || response.status === 422) {
      throw new RateProviderError(
        'This currency pair or date is not available from the selected source.',
        response.status,
      )
    }
    throw new RateProviderError('The rate service could not complete this request.', response.status)
  }
  try {
    return (await response.json()) as unknown
  } catch {
    throw new RateProviderError('The rate service returned unreadable data.', response.status)
  }
}

function mapRates(
  payload: unknown,
  base: string,
  source: string,
  type: RateType,
  sourceKey?: string,
): RateMap {
  const rows = rateRowsSchema.parse(payload)
  if (rows.length === 0)
    throw new RateProviderError(`No published rates are currently available for ${base}.`)
  const first = rows.at(0)
  if (!first) throw new RateProviderError(`No published rates are currently available for ${base}.`)
  const latestDate = rows.reduce((latest, row) => (row.date > latest ? row.date : latest), first.date)
  const rates: Record<string, string> = { [base]: '1' }
  const rateDates: Record<string, string> = { [base]: latestDate }
  for (const row of rows) {
    if (row.base !== base) continue
    const existingDate = rateDates[row.quote]
    if (existingDate === undefined || row.date >= existingDate) {
      rates[row.quote] = row.rate
      rateDates[row.quote] = row.date
    }
  }
  if (Object.keys(rates).length === 1)
    throw new RateProviderError(`No quotes were published for ${base} on ${latestDate}.`)
  return {
    base,
    rates,
    rateDates,
    date: latestDate,
    source: sourceKey ? `${source} (${sourceKey.toUpperCase()})` : source,
    type,
    fetchedAt: new Date().toISOString(),
  }
}

export async function fetchCurrencies(signal?: AbortSignal): Promise<CurrencyMeta[]> {
  const payload = await fetchJson(new URL(`${API_BASE}/currencies`), signal)
  return currenciesSchema.parse(payload).map(normalizeCurrency)
}

export async function fetchLatestRates(base: string, signal?: AbortSignal): Promise<RateMap> {
  const url = new URL(`${API_BASE}/rates`)
  url.searchParams.set('base', base.toUpperCase())
  return mapRates(
    await fetchJson(url, signal),
    base.toUpperCase(),
    'Frankfurter daily blended reference',
    'blended-reference',
  )
}

export async function fetchRatesAt(base: string, date: string, signal?: AbortSignal): Promise<RateMap> {
  const url = new URL(`${API_BASE}/rates`)
  url.searchParams.set('base', base.toUpperCase())
  url.searchParams.set('date', date)
  return mapRates(
    await fetchJson(url, signal),
    base.toUpperCase(),
    'Frankfurter daily blended reference',
    'blended-reference',
  )
}

export async function fetchPairRate(
  base: string,
  quote: string,
  signal?: AbortSignal,
): Promise<RateObservation> {
  const normalizedBase = base.toUpperCase()
  const normalizedQuote = quote.toUpperCase()
  if (normalizedBase === normalizedQuote) {
    return {
      base: normalizedBase,
      quote: normalizedQuote,
      rate: '1',
      date: new Date().toISOString().slice(0, 10),
      source: 'Same-currency identity',
      type: 'identity',
      fetchedAt: new Date().toISOString(),
    }
  }
  const url = new URL(`${API_BASE}/rate/${normalizedBase.toLowerCase()}/${normalizedQuote.toLowerCase()}`)
  const row = rateRowSchema.parse(await fetchJson(url, signal))
  return {
    base: row.base,
    quote: row.quote,
    rate: row.rate,
    date: row.date,
    source: 'Frankfurter daily blended reference',
    type: 'blended-reference',
    fetchedAt: new Date().toISOString(),
  }
}

export async function fetchHistoricalRates(
  base: string,
  quote: string,
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<RateHistoryPoint[]> {
  const url = new URL(`${API_BASE}/rates`)
  url.searchParams.set('base', base.toUpperCase())
  url.searchParams.set('quotes', quote.toUpperCase())
  url.searchParams.set('from', from)
  url.searchParams.set('to', to)
  const rows = rateRowsSchema.parse(await fetchJson(url, signal))
  return rows
    .filter((row) => row.base === base.toUpperCase() && row.quote === quote.toUpperCase())
    .map(({ date, rate }) => ({ date, rate }))
    .sort((left, right) => left.date.localeCompare(right.date))
}

export async function fetchSbpRate(
  base: string,
  quote: string,
  signal?: AbortSignal,
): Promise<RateObservation> {
  const normalizedBase = base.toUpperCase()
  const normalizedQuote = quote.toUpperCase()
  const url = new URL(
    `${API_BASE}/providers/sbp/rate/${normalizedBase.toLowerCase()}/${normalizedQuote.toLowerCase()}`,
  )
  const row = rateRowSchema.parse(await fetchJson(url, signal))
  return {
    base: row.base,
    quote: row.quote,
    rate: row.rate,
    date: row.date,
    source: 'State Bank of Pakistan source via Frankfurter',
    sourceKey: 'SBP',
    type: 'provider-reference',
    fetchedAt: new Date().toISOString(),
  }
}

export function isStaleObservation(date: string, now = new Date(), thresholdDays = 7): boolean {
  const observation = new Date(`${date}T00:00:00Z`)
  const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const ageDays = Math.floor((current.getTime() - observation.getTime()) / 86_400_000)
  return ageDays > thresholdDays
}
