import { useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Check, GitCompareArrows, X } from 'lucide-react'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateHistoryChart, { type ChartSeries } from '../../components/charts/RateHistoryChart'
import RateSource from '../../components/currency/RateSource'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeading,
} from '../../components/ui/Primitives'
import { useCurrencies } from '../../hooks/useRates'
import { fetchHistoricalRates } from '../../services/providers/frankfurter'
import { useSettingsStore } from '../../stores/settingsStore'
import { currencyFlag, currencyName } from '../../utils/currency'
import { dateDaysAgo, isoToday } from '../../utils/money/date'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { percentageChange } from '../../utils/money/calculations'
import { decimal } from '../../utils/money/decimal'
import { downloadCsv } from '../../utils/csv'

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef6b65']

export default function ComparisonPage() {
  const settings = useSettingsStore()
  const update = useSettingsStore((state) => state.update)
  const currencies = useCurrencies()
  const [base, setBase] = useState(settings.baseCurrency)
  const [quotes, setQuotes] = useState<string[]>(['PKR', 'EUR', 'GBP'])
  const [days, setDays] = useState(90)
  const from = dateDaysAgo(days - 1)
  const to = isoToday()
  const latestQueries = useQueries({
    queries: quotes.map(() => ({
      queryKey: ['rates', base],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        import('../../services/providers/frankfurter').then(({ fetchLatestRates }) =>
          fetchLatestRates(base, signal),
        ),
      staleTime: 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
    })),
  })
  const historyQueries = useQueries({
    queries: quotes.map((quote) => ({
      queryKey: ['rate-history', base, quote, from, to],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchHistoricalRates(base, quote, from, to, signal),
      staleTime: 24 * 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      meta: { persist: true },
    })),
  })
  const rows = useMemo(
    () =>
      quotes.map((quote, index) => {
        const points = historyQueries[index]?.data ?? []
        const first = points.at(0)
        const last = points.at(-1)
        const change = first && last ? percentageChange(first.rate, last.rate) : null
        const current = latestQueries[index]?.data
        return {
          quote,
          points,
          change,
          currentRate: current?.rates[quote],
          date: current?.rateDates[quote] ?? current?.date,
          source: current,
        }
      }),
    [historyQueries, latestQueries, quotes],
  )
  const chartData = useMemo<ChartSeries[]>(() => {
    const dates = [...new Set(rows.flatMap((row) => row.points.map((point) => point.date)))].sort()
    return dates.map((date) => {
      const result: ChartSeries = { date }
      rows.forEach((row, index) => {
        const first = row.points[0]?.rate
        const point = row.points.find((item) => item.date === date)
        result[`series-${index}`] = point && first ? decimal(point.rate).div(first).mul(100).toNumber() : null
      })
      return result
    })
  }, [rows])
  const currencyList = currencies.data?.filter((currency) => currency.type === 'currency') ?? []
  const notIncluded =
    quotes.length < 5
      ? currencyList.filter(
          (currency) =>
            currency.code !== base &&
            !quotes.includes(currency.code) &&
            latestQueries[0]?.data?.rates[currency.code] !== undefined,
        )
      : []

  function addQuote(code: string) {
    if (code === base || quotes.includes(code) || quotes.length >= 5) return
    setQuotes((current) => [...current, code])
  }

  function removeQuote(code: string) {
    if (quotes.length <= 2) return
    setQuotes((current) => current.filter((quote) => quote !== code))
  }

  function exportComparison() {
    downloadCsv(
      `forexpulse-comparison-${base}-${from}-to-${to}.csv`,
      [
        'Base',
        'Quote',
        'Observation count',
        'First available',
        'First rate',
        'Latest available',
        'Latest rate',
        'Change %',
      ],
      rows.map((row) => [
        base,
        row.quote,
        row.points.length,
        row.points[0]?.date ?? '',
        row.points[0]?.rate ?? '',
        row.points.at(-1)?.date ?? '',
        row.points.at(-1)?.rate ?? '',
        row.change?.toString() ?? '',
      ]),
    )
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="RELATIVE PERFORMANCE"
        title="Compare currencies"
        description="Compare two to five currencies against one base. The chart rebases each series to 100 at its first available observation; it is not a buy or sell signal."
        actions={
          <button
            className="button button-outline"
            type="button"
            onClick={exportComparison}
            disabled={!rows.some((row) => row.points.length)}
          >
            <GitCompareArrows size={15} />
            Export comparison
          </button>
        }
      />
      <Card className="comparison-control-card">
        <div className="comparison-controls">
          <CurrencySelector
            label="Common base currency"
            value={base}
            onChange={(code) => {
              setBase(code)
              update({ baseCurrency: code })
              setQuotes((current) => current.filter((item) => item !== code).slice(0, 5))
            }}
            currencies={currencyList}
          />
          <div className="comparison-range">
            <span className="field-label">Comparison range</span>
            <div className="range-pills" role="group" aria-label="Comparison date range">
              {[
                { label: '30D', days: 30 },
                { label: '90D', days: 90 },
                { label: '6M', days: 182 },
                { label: '1Y', days: 365 },
              ].map((item) => (
                <button
                  className={days === item.days ? 'range-pill is-active' : 'range-pill'}
                  type="button"
                  key={item.days}
                  aria-pressed={days === item.days}
                  onClick={() => setDays(item.days)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="selected-currencies">
          <span className="field-label">
            Selected currencies <small>({quotes.length}/5)</small>
          </span>
          <div className="selected-currency-pills">
            {quotes.map((code, index) => (
              <button
                type="button"
                className="selected-currency-pill"
                key={code}
                onClick={() => removeQuote(code)}
                aria-label={`Remove ${code} from comparison`}
              >
                <span style={{ color: COLORS[index] }}>{currencyFlag(code) || '◈'}</span>
                <strong>{code}</strong>
                <X size={13} />
              </button>
            ))}
            {quotes.length < 5 && (
              <label className="add-comparison-currency">
                <span className="sr-only">Add currency</span>
                <select value="" onChange={(event) => addQuote(event.target.value)}>
                  <option value="">+ Add currency</option>
                  {notIncluded.map((currency) => (
                    <option value={currency.code} key={currency.code}>
                      {currency.code} · {currency.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </Card>

      <Card className="comparison-chart-card">
        <CardHeading
          title="Normalized performance"
          description={`Each series starts at 100 on its own first available observation. Gaps remain gaps; only real dated values are plotted.`}
          action={<span className="normalization-badge">Start = 100</span>}
        />
        {historyQueries.some((query) => query.isLoading) && (
          <LoadingState label="Loading comparable historical observations" />
        )}
        {historyQueries.some((query) => query.isError) && (
          <ErrorState
            message="One or more currency histories could not be loaded."
            onRetry={() => historyQueries.forEach((query) => void query.refetch())}
          />
        )}
        {chartData.length > 0 ? (
          <RateHistoryChart
            data={chartData}
            normalized
            lines={quotes.map((quote, index) => ({
              key: `series-${index}`,
              label: `${base}/${quote}`,
              color: COLORS[index] ?? '#10b981',
            }))}
          />
        ) : (
          !historyQueries.some((query) => query.isLoading) && (
            <EmptyState
              title="No comparison observations"
              description="Choose another date range or supported currency pair."
            />
          )
        )}
      </Card>

      <Card className="comparison-table-card">
        <CardHeading
          title="Pair comparison"
          description="Change is calculated from the first to last returned observation in the selected period."
        />
        <div className="table-scroll">
          <table className="data-table">
            <caption className="sr-only">Normalized currency comparison results</caption>
            <thead>
              <tr>
                <th scope="col">Currency pair</th>
                <th scope="col">Latest published rate</th>
                <th scope="col">Latest date</th>
                <th scope="col" className="numeric-cell">
                  Observed change
                </th>
                <th scope="col">Observations</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const currency = currencies.data?.find((item) => item.code === row.quote)
                return (
                  <tr key={row.quote}>
                    <td>
                      <span className="currency-table-cell">
                        <span className="currency-flag" aria-hidden="true">
                          {currencyFlag(row.quote) || '◈'}
                        </span>
                        <span>
                          <strong>
                            {base}/{row.quote}
                          </strong>
                          <small>{currencyName(currency, row.quote)}</small>
                        </span>
                      </span>
                    </td>
                    <td className="rate-value-cell">
                      {row.currentRate ? formatCurrency(row.currentRate, row.quote, 'en', false) : '—'}
                    </td>
                    <td>{row.date ? formatDate(row.date) : '—'}</td>
                    <td className="numeric-cell">
                      {row.change === null ? (
                        '—'
                      ) : (
                        <span className={row.change.isNegative() ? 'movement-negative' : 'movement-positive'}>
                          {row.change.isNegative() ? '−' : '+'}
                          {formatPercent(row.change.abs(), 'en', 2)}
                        </span>
                      )}
                    </td>
                    <td>{row.points.length}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {rows
          .map((row) => row.source)
          .filter(Boolean)
          .slice(0, 1)
          .map((source) => (
            <div key={source!.source} className="rates-source-row">
              <RateSource observation={source!} cached={latestQueries.some((query) => query.isStale)} />
            </div>
          ))}
        <p className="section-source-note">
          <Check size={13} /> Source values are reference rates from one Frankfurter dataset. Historical
          returns describe past observations and do not predict future rates.
        </p>
      </Card>
    </div>
  )
}
