import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { useCurrencies, useHistoricalRates } from '../../hooks/useRates'
import { useSettingsStore } from '../../stores/settingsStore'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { decimal, positive } from '../../utils/money/decimal'
import { percentageChange, sortRateHistory } from '../../utils/money/calculations'
import { dateDaysAgo, daysBetween, isoToday } from '../../utils/money/date'
import { downloadCsv } from '../../utils/csv'
import ConversionHistory from './ConversionHistory'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateHistoryChart from '../../components/charts/RateHistoryChart'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingState,
  PageHeading,
  StatCard,
} from '../../components/ui/Primitives'

const RANGES = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '6M', days: 182 },
  { label: '1Y', days: 365 },
]

export default function HistoryPage() {
  const settings = useSettingsStore()
  const updateSettings = useSettingsStore((state) => state.update)
  const currencies = useCurrencies()
  const [base, setBase] = useState(settings.baseCurrency)
  const [quote, setQuote] = useState(settings.quoteCurrency)
  const [from, setFrom] = useState(dateDaysAgo(30))
  const [to, setTo] = useState(isoToday())
  const [range, setRange] = useState(30)
  const validRange = Boolean(from && to && from <= to && to <= isoToday())
  const query = useHistoricalRates(base, quote, from, to, validRange)
  const points = useMemo(() => (query.data ? sortRateHistory(query.data) : []), [query.data])
  const statistics = useMemo(() => {
    const first = points.at(0)
    const last = points.at(-1)
    if (!first || !last) return null
    const values = points.map((point) => positive(point.rate))
    const min = values.reduce((best, value) => DecimalMin(best, value))
    const max = values.reduce((best, value) => DecimalMax(best, value))
    const average = values.reduce((sum, value) => sum.plus(value), decimal(0)).div(values.length)
    const change = points.length > 1 ? percentageChange(first.rate, last.rate) : null
    return { min, max, average, change }
  }, [points])

  function chooseRange(days: number) {
    setRange(days)
    setFrom(dateDaysAgo(days - 1))
    setTo(isoToday())
  }

  function exportHistory() {
    downloadCsv(
      `forexpulse-${base.toLowerCase()}-${quote.toLowerCase()}-${from}-to-${to}.csv`,
      ['Date', 'Base', 'Quote', 'Rate', 'Source'],
      points.map((point) => [
        point.date,
        base,
        quote,
        point.rate.toString(),
        'Frankfurter daily blended reference',
      ]),
    )
  }

  const verifiedCurrencies = currencies.data?.filter((currency) => currency.type === 'currency') ?? []
  const hasGaps = points.length > 0 && points.length < daysBetween(from, to)

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="DATED OBSERVATIONS"
        title="Historical rate analytics"
        description="Explore provider-published reference rates over time. The chart includes only available dated observations—no missing values are filled in."
        actions={
          <button
            type="button"
            className="button button-outline"
            onClick={exportHistory}
            disabled={!points.length}
          >
            <Download size={15} />
            Export CSV
          </button>
        }
      />
      <Card className="history-control-card">
        <div className="history-controls-grid">
          <CurrencySelector
            label="Base currency"
            value={base}
            onChange={(code) => {
              setBase(code)
              updateSettings({ baseCurrency: code })
            }}
            currencies={verifiedCurrencies}
          />
          <CurrencySelector
            label="Quote currency"
            value={quote}
            onChange={(code) => {
              setQuote(code)
              updateSettings({ quoteCurrency: code })
            }}
            currencies={verifiedCurrencies}
          />
          <label className="form-field">
            <span>From</span>
            <input
              type="date"
              value={from}
              max={to}
              onChange={(event) => {
                setFrom(event.target.value)
                setRange(0)
              }}
            />
          </label>
          <label className="form-field">
            <span>To</span>
            <input
              type="date"
              value={to}
              min={from}
              max={isoToday()}
              onChange={(event) => {
                setTo(event.target.value)
                setRange(0)
              }}
            />
          </label>
        </div>
        <div className="history-range-row">
          <div className="range-pills" role="group" aria-label="Common historical ranges">
            {RANGES.map((item) => (
              <button
                key={item.days}
                type="button"
                className={range === item.days ? 'range-pill is-active' : 'range-pill'}
                aria-pressed={range === item.days}
                onClick={() => chooseRange(item.days)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="history-range-caption">
            {validRange
              ? `${daysBetween(from, to)} calendar days · provider dates only`
              : 'Choose a valid past or current date range'}
          </span>
        </div>
      </Card>

      {!validRange && (
        <InlineNotice tone="warning">
          The end date must be today or earlier and not before the start date.
        </InlineNotice>
      )}
      {query.isLoading && (
        <Card>
          <LoadingState label="Loading dated exchange-rate observations" />
        </Card>
      )}
      {query.isError && <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />}
      {query.data && points.at(0) && points.at(-1) && statistics && (
        <>
          <div className="stats-grid history-stat-grid">
            <StatCard
              label="First observation"
              value={formatCurrency(points.at(0)!.rate, quote, 'en', false)}
              detail={formatDate(points.at(0)!.date)}
            />
            <StatCard
              label="Latest observation"
              value={formatCurrency(points.at(-1)!.rate, quote, 'en', false)}
              detail={formatDate(points.at(-1)!.date)}
            />
            <StatCard
              label="Range minimum"
              value={formatCurrency(statistics!.min, quote, 'en', false)}
              detail="Observed value"
            />
            <StatCard
              label="Range maximum"
              value={formatCurrency(statistics!.max, quote, 'en', false)}
              detail="Observed value"
            />
            <StatCard
              label="Observation average"
              value={formatCurrency(statistics!.average, quote, 'en', false)}
              detail={`${points.length} observations`}
            />
            <StatCard
              label="Change across observations"
              value={statistics!.change === null ? '—' : formatPercent(statistics!.change, 'en', 2)}
              detail="First to last available value"
            />
          </div>
          <Card className="full-chart-card">
            <CardHeading
              title={`${base}/${quote}`}
              description={`${points.length} available reference observations`}
            />
            <RateHistoryChart
              data={points.map((point) => ({ date: point.date, rate: Number(point.rate) }))}
              lines={[{ key: 'rate', label: `${base}/${quote}`, color: '#10b981' }]}
            />
          </Card>
          <Card className="observations-table-card">
            <CardHeading
              title="Available observations"
              description="Every value keeps the provider's observation date."
            />
            <div className="table-scroll">
              <table className="data-table">
                <caption className="sr-only">
                  Dated {base} to {quote} exchange-rate observations
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Observation date</th>
                    <th scope="col" className="numeric-cell">
                      Rate
                    </th>
                    <th scope="col">Provider</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr key={point.date}>
                      <td>{formatDate(point.date)}</td>
                      <td className="numeric-cell rate-value-cell">
                        {formatCurrency(point.rate, quote, 'en', false)}
                      </td>
                      <td>Frankfurter daily blended reference</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
      {query.data && points.length === 0 && (
        <Card>
          <EmptyState
            title="No historical observations in this range"
            description="Try a wider date range. The provider may not have published a value for this pair in the selected period."
          />
        </Card>
      )}
      {hasGaps && (
        <InlineNotice>
          {daysBetween(from, to) - points.length} calendar date(s) have no returned observation. They were not
          interpolated or filled.
        </InlineNotice>
      )}
      <ConversionHistory />
    </div>
  )
}

function DecimalMin(left: ReturnType<typeof decimal>, right: ReturnType<typeof decimal>) {
  return left.lessThan(right) ? left : right
}
function DecimalMax(left: ReturnType<typeof decimal>, right: ReturnType<typeof decimal>) {
  return left.greaterThan(right) ? left : right
}
