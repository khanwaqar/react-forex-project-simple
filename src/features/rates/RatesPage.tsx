import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Download, Heart, Search } from 'lucide-react'
import { useCurrencies, useLatestRates, useRatesAt } from '../../hooks/useRates'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWatchlistStore } from '../../stores/watchlistStore'
import type { CurrencyMeta } from '../../types/currency'
import { currencyFlag } from '../../utils/currency'
import { dateDaysAgo } from '../../utils/money/date'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { percentageChange } from '../../utils/money/calculations'
import { decimal } from '../../utils/money/decimal'
import { isStaleObservation } from '../../services/providers/frankfurter'
import { announceAction } from '../../utils/feedback'
import { downloadCsv } from '../../utils/csv'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeading,
} from '../../components/ui/Primitives'

type SortKey = 'code' | 'rate' | 'movement'

interface TableRate {
  currency: CurrencyMeta
  rate: string
  date: string
  previous?: string
  previousDate?: string
  change: ReturnType<typeof percentageChange>
}

export default function RatesPage() {
  const settings = useSettingsStore()
  const updateSettings = useSettingsStore((state) => state.update)
  const pairs = useWatchlistStore((state) => state.pairs)
  const togglePair = useWatchlistStore((state) => state.togglePair)
  const currenciesQuery = useCurrencies()
  const base = settings.baseCurrency || 'USD'
  const ratesQuery = useLatestRates(base)
  const previousQuery = useRatesAt(base, dateDaysAgo(1), Boolean(ratesQuery.data))
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('code')
  const [descending, setDescending] = useState(false)
  const currencyMap = useMemo(
    () => new Map((currenciesQuery.data ?? []).map((currency) => [currency.code, currency])),
    [currenciesQuery.data],
  )

  const rows = useMemo<TableRate[]>(() => {
    if (!ratesQuery.data) return []
    const needle = search.trim().toLowerCase()
    const result: TableRate[] = []
    for (const [code, rate] of Object.entries(ratesQuery.data.rates)) {
      if (code === base) continue
      const currency = currencyMap.get(code)
      if (!currency || currency.type !== 'currency') continue
      const previous = previousQuery.data?.rates[code]
      const previousDate = previousQuery.data?.rateDates[code]
      const date = ratesQuery.data.rateDates[code] ?? ratesQuery.data.date
      const hasComparableObservation =
        previous !== undefined && previousDate !== undefined && previousDate < date
      const change = hasComparableObservation ? percentageChange(previous, rate) : null
      if (`${code} ${currency.name} ${currency.symbol || ''}`.toLowerCase().includes(needle)) {
        result.push({
          currency,
          rate,
          date,
          previous: hasComparableObservation ? previous : undefined,
          previousDate: hasComparableObservation ? previousDate : undefined,
          change,
        })
      }
    }
    result.sort((left, right) => {
      const comparison =
        sort === 'code'
          ? left.currency.code.localeCompare(right.currency.code)
          : sort === 'rate'
            ? decimal(left.rate).comparedTo(decimal(right.rate)) || 0
            : (left.change?.comparedTo(right.change ?? 0) ?? (right.change ? -1 : left.change ? 1 : 0))
      return comparison * (descending ? -1 : 1)
    })
    return result
  }, [base, currencyMap, descending, previousQuery.data, ratesQuery.data, search, sort])

  function changeSort(key: SortKey) {
    if (sort === key) setDescending((value) => !value)
    else {
      setSort(key)
      setDescending(false)
    }
  }

  function exportRates() {
    downloadCsv(
      `forexpulse-${base.toLowerCase()}-rates-${ratesQuery.data?.date || 'unavailable'}.csv`,
      [
        'Base currency',
        'Quote currency',
        'Currency name',
        'Rate',
        'Rate date',
        'Previous rate',
        'Previous date',
        'Change %',
        'Source',
      ],
      rows.map((row) => [
        base,
        row.currency.code,
        row.currency.name,
        row.rate,
        row.date,
        row.previous ?? '',
        row.previousDate ?? '',
        row.change?.toString() ?? '',
        ratesQuery.data?.source ?? '',
      ]),
    )
  }

  const SortIcon = descending ? ArrowDownWideNarrow : ArrowUpWideNarrow

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="MARKET REFERENCE"
        title="Exchange rates"
        description="Browse dated central-bank and official-institution reference rates. Movements appear only when two distinct observations exist."
        actions={
          <button
            type="button"
            className="button button-outline"
            onClick={exportRates}
            disabled={!rows.length}
          >
            <Download size={15} />
            Export CSV
          </button>
        }
      />
      <Card className="rates-controls-card">
        <div className="rates-controls">
          <CurrencySelector
            label="Base currency"
            value={base}
            onChange={(code) => updateSettings({ baseCurrency: code })}
            currencies={currenciesQuery.data?.filter((currency) => currency.type === 'currency') ?? []}
          />
          <label className="table-search">
            <span className="field-label">Find a currency</span>
            <span className="table-search-box">
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search code or name"
              />
            </span>
          </label>
          <div className="rates-snapshot-info">
            <span>Response snapshot date · individual rows may differ</span>
            <strong>{ratesQuery.data ? formatDate(ratesQuery.data.date) : 'Waiting for data'}</strong>
          </div>
        </div>
        {ratesQuery.data && (
          <div className="rates-source-row">
            <RateSource observation={ratesQuery.data} cached={ratesQuery.isStale || previousQuery.isStale} />
            <span>Rates are middle/reference values. Actual provider quotes may differ.</span>
          </div>
        )}
      </Card>
      {currenciesQuery.isError && !currenciesQuery.data && (
        <ErrorState message={currenciesQuery.error.message} onRetry={() => void currenciesQuery.refetch()} />
      )}
      {ratesQuery.isLoading && (
        <Card>
          <LoadingState label={`Loading ${base} reference rates`} />
        </Card>
      )}
      {ratesQuery.isError && !ratesQuery.data && (
        <ErrorState message={ratesQuery.error.message} onRetry={() => void ratesQuery.refetch()} />
      )}
      {ratesQuery.data && (
        <Card className="rates-table-card">
          <CardHeading
            title={`${rows.length} published quotes`}
            description={`Base: ${base} · ${ratesQuery.data.source}`}
            action={
              previousQuery.isFetching ? (
                <span className="subtle-status">Checking prior observations…</span>
              ) : undefined
            }
          />
          <div className="table-scroll">
            <table className="data-table rates-data-table">
              <caption className="sr-only">
                Published currency exchange rates for base currency {base}
              </caption>
              <thead>
                <tr>
                  <th scope="col">
                    <button className="table-sort-button" type="button" onClick={() => changeSort('code')}>
                      Currency <SortIcon size={14} />
                    </button>
                  </th>
                  <th scope="col" className="numeric-cell">
                    <button className="table-sort-button" type="button" onClick={() => changeSort('rate')}>
                      1 {base} equals <SortIcon size={14} />
                    </button>
                  </th>
                  <th scope="col">Observation date</th>
                  <th scope="col" className="numeric-cell">
                    <button
                      className="table-sort-button"
                      type="button"
                      onClick={() => changeSort('movement')}
                    >
                      Change vs earlier available <SortIcon size={14} />
                    </button>
                  </th>
                  <th scope="col">
                    <span className="sr-only">Favorite</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const favorite = pairs.some(
                    (pair) => pair.base === base && pair.quote === row.currency.code,
                  )
                  return (
                    <tr key={row.currency.code}>
                      <td data-label="Currency">
                        <div className="currency-table-cell">
                          <span className="currency-flag" aria-hidden="true">
                            {currencyFlag(row.currency.code) || '◈'}
                          </span>
                          <span>
                            <strong>{row.currency.code}</strong>
                            <small>{row.currency.name}</small>
                          </span>
                        </div>
                      </td>
                      <td data-label={`1 ${base} equals`} className="numeric-cell rate-value-cell">
                        {formatCurrency(row.rate, row.currency.code, 'en', false)}
                      </td>
                      <td data-label="Observation date">
                        <span
                          className={`observation-date ${isStaleObservation(row.date) ? 'observation-stale' : ''}`}
                        >
                          {formatDate(row.date)}
                          {isStaleObservation(row.date) && (
                            <small className="stale-label">Older than 7 days</small>
                          )}
                        </span>
                        {row.previousDate && (
                          <small className="previous-date-note">
                            Compared with {formatDate(row.previousDate)}
                          </small>
                        )}
                      </td>
                      <td data-label="Change vs earlier available" className="numeric-cell">
                        {row.change === null ? (
                          <span className="no-movement">No distinct prior observation</span>
                        ) : (
                          <span
                            className={`movement-value ${row.change.isNegative() ? 'movement-negative' : 'movement-positive'}`}
                          >
                            {row.change.isNegative() ? '−' : '+'}
                            {formatPercent(row.change.abs(), 'en', 2)}
                          </span>
                        )}
                      </td>
                      <td data-label="Watchlist">
                        <button
                          type="button"
                          className={`icon-action table-favorite ${favorite ? 'is-favorite' : ''}`}
                          aria-label={`${favorite ? 'Remove' : 'Add'} ${base}/${row.currency.code} ${favorite ? 'from' : 'to'} watchlist`}
                          aria-pressed={favorite}
                          onClick={() => {
                            togglePair({ base, quote: row.currency.code })
                            announceAction(
                              `${favorite ? 'Removed' : 'Saved'} ${base}/${row.currency.code} ${favorite ? 'from' : 'to'} your browser watchlist.`,
                            )
                          }}
                        >
                          <Heart size={16} fill={favorite ? 'currentColor' : 'none'} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <EmptyState
              title="No currencies match this search"
              description="Try another currency code or name."
            />
          )}
          <div className="rates-table-footer">
            The comparison uses the previous requested calendar date. A movement is omitted when the provider
            supplies no distinct earlier observation for that quote.
          </div>
        </Card>
      )}
    </div>
  )
}
