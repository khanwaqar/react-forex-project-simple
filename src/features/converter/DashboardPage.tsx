import { useMemo, useState } from 'react'
import { lazy, Suspense } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarRange,
  CircleDollarSign,
  Clock3,
  Globe2,
  Plane,
  Plus,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useWatchlistStore } from '../../stores/watchlistStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useCurrencies, useHistoricalRates, useLatestRates } from '../../hooks/useRates'
import { currencyFlag, currencyName } from '../../utils/currency'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { percentageChange } from '../../utils/money/calculations'
import { dateInputValue } from '../../utils/money/date'
import ConverterPanel from '../../components/currency/ConverterPanel'
import MultiCurrencyPanel from './MultiCurrencyPanel'
import RateSource from '../../components/currency/RateSource'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingState,
  PageHeading,
} from '../../components/ui/Primitives'
import type { RateHistoryPoint } from '../../types/currency'

const HistoricalSparkline = lazy(() => import('./HistoricalSparkline'))
const QUICK_QUOTES = ['PKR', 'EUR', 'GBP', 'AED', 'SAR', 'JPY']
const QUICK_TOOLS = [
  {
    to: '/freelance',
    title: 'Freelance income',
    description: 'Estimate fees and net local earnings.',
    icon: CircleDollarSign,
  },
  {
    to: '/remittance',
    title: 'Compare transfer quotes',
    description: 'Compare manually entered rates and fees.',
    icon: ArrowRight,
  },
  { to: '/travel', title: 'Travel budget', description: 'Plan expenses in two currencies.', icon: Plane },
  {
    to: '/business',
    title: 'Business calculators',
    description: 'Invoice, landed cost and pricing.',
    icon: BriefcaseBusiness,
  },
  {
    to: '/holdings',
    title: 'Currency holdings',
    description: 'Track a local record of balances.',
    icon: Wallet,
  },
  {
    to: '/history',
    title: 'Historical rates',
    description: 'Explore dated observations.',
    icon: CalendarRange,
  },
]

function startDate(daysAgo: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return dateInputValue(date)
}

function RateQuote({ base, quote }: { base: string; quote: string }) {
  const query = useLatestRates(base)
  const currencies = useCurrencies()
  const currency = currencies.data?.find((item) => item.code === quote)
  const rate = query.data?.rates[quote]
  return (
    <article className="quick-rate-card">
      <span className="quick-rate-flag" aria-hidden="true">
        {currencyFlag(quote) || '◈'}
      </span>
      <div className="quick-rate-copy">
        <span>
          {base}/{quote}
        </span>
        <strong>
          {rate ? formatCurrency(rate, quote, 'en', false) : query.isLoading ? 'Loading…' : 'Unavailable'}
        </strong>
        <small>{currencyName(currency, quote)}</small>
      </div>
      {query.data && (
        <span className="quick-rate-date">
          {formatDate(query.data.rateDates[quote] ?? query.data.date, 'en', {
            month: 'short',
            day: 'numeric',
          })}
        </span>
      )}
    </article>
  )
}

function WatchPair({ base, quote }: { base: string; quote: string }) {
  const { data, isLoading, isError } = useLatestRates(base)
  const value = data?.rates[quote]
  return (
    <div className="watch-pair-row">
      <div className="pair-lockup">
        <span className="pair-circle">{currencyFlag(base) || '◈'}</span>
        <span>
          <strong>
            {base}/{quote}
          </strong>
          <small>
            {data
              ? `Rate date ${formatDate(data.rateDates[quote] ?? data.date)}`
              : isError
                ? 'Rate unavailable'
                : 'Loading dated quote'}
          </small>
        </span>
      </div>
      <strong className="watch-pair-value">
        {value ? formatCurrency(value, quote, 'en', false) : isLoading ? '—' : '—'}
      </strong>
    </div>
  )
}

function HistorySnapshot({ points }: { points: RateHistoryPoint[] }) {
  const first = points.at(0)
  const last = points.at(-1)
  const change = useMemo(
    () => (first && last ? percentageChange(first.rate, last.rate) : null),
    [first, last],
  )
  return (
    <div className="history-snapshot">
      <div className="history-snapshot-stats">
        <div>
          <span>First available</span>
          <strong>{first ? formatCurrency(first.rate, 'PKR', 'en', false) : '—'}</strong>
          <small>{first ? formatDate(first.date) : ''}</small>
        </div>
        <div>
          <span>Latest observation</span>
          <strong>{last ? formatCurrency(last.rate, 'PKR', 'en', false) : '—'}</strong>
          <small>{last ? formatDate(last.date) : ''}</small>
        </div>
        <div>
          <span>Observed change</span>
          <strong
            className={change === null ? '' : change.isNegative() ? 'movement-negative' : 'movement-positive'}
          >
            {change === null ? '—' : formatPercent(change, 'en', 2)}
          </strong>
          <small>Actual dated values</small>
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const pairs = useWatchlistStore((state) => state.pairs)
  const recentPairs = useWatchlistStore((state) => state.recentPairs)
  const updateSettings = useSettingsStore((state) => state.update)
  const rates = useLatestRates('USD')
  const history = useHistoricalRates('USD', 'PKR', startDate(30), new Date().toISOString().slice(0, 10))
  const [range, setRange] = useState(30)
  const historical = useHistoricalRates('USD', 'PKR', startDate(range), new Date().toISOString().slice(0, 10))
  const activeHistory = range === 30 ? history : historical
  const supportedQuotes = QUICK_QUOTES.filter((code) => rates.data?.rates[code] !== undefined)
  const popularBase = 'USD'

  return (
    <div className="page-stack dashboard-page">
      <PageHeading
        eyebrow="CURRENCY INTELLIGENCE"
        title="Know your rates. Understand your money."
        description="Reference-rate conversions and practical money tools, with the date and source always in view."
        actions={
          <Link to="/rates" className="button button-outline">
            Explore rates <ArrowRight size={15} />
          </Link>
        }
      />

      <div className="dashboard-hero-grid">
        <div className="dashboard-converter">
          <ConverterPanel />
          <MultiCurrencyPanel />
        </div>
        <aside className="dashboard-side-stack">
          <Card className="market-summary-card">
            <CardHeading
              title="Market reference"
              description="One published observation at a time."
              action={
                <span className="market-avatar">
                  <Globe2 size={18} />
                </span>
              }
            />
            {rates.isLoading && <LoadingState label="Fetching published rates" />}
            {rates.isError && !rates.data && (
              <ErrorState message={rates.error.message} onRetry={() => void rates.refetch()} />
            )}
            {rates.data && (
              <>
                <div className="summary-primary-rate">
                  <div>
                    <span>USD / PKR</span>
                    <strong>
                      {rates.data.rates.PKR ? formatCurrency(rates.data.rates.PKR, 'PKR', 'en', false) : '—'}
                    </strong>
                  </div>
                  <span className="reference-tag">
                    <span />
                    Reference
                  </span>
                </div>
                <RateSource observation={rates.data} cached={rates.isStale} />
                <p className="summary-note">
                  Frankfurter blends dated central-bank and other official reference observations. It is not
                  an executable bank or exchange-counter quote.
                </p>
              </>
            )}
            <Link className="card-inline-link" to="/pakistan">
              Open Pakistan currency hub <ArrowRight size={14} />
            </Link>
          </Card>
          <Card className="quick-tools-card">
            <CardHeading title="Money tools" description="Plan with your own assumptions." />
            <div className="quick-tool-links">
              <Link to="/freelance">
                <CircleDollarSign size={16} />
                <span>Freelance take-home estimate</span>
                <ArrowRight size={14} />
              </Link>
              <Link to="/remittance">
                <ArrowRight size={16} />
                <span>Compare transfer quotes</span>
                <ArrowRight size={14} />
              </Link>
              <Link to="/travel">
                <Plane size={16} />
                <span>Travel budget planner</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      <section className="section-block">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">QUICK REFERENCE</p>
            <h2>Popular currencies against USD</h2>
          </div>
          <Link to="/rates" className="text-link">
            Full rates table <ArrowRight size={15} />
          </Link>
        </div>
        {rates.isError && !rates.data ? (
          <ErrorState message={rates.error.message} onRetry={() => void rates.refetch()} />
        ) : rates.data && supportedQuotes.length === 0 ? (
          <InlineNotice tone="warning">
            These pairs are not available in the current provider response.
          </InlineNotice>
        ) : (
          <div className="quick-rate-grid">
            {(supportedQuotes.length ? supportedQuotes : QUICK_QUOTES).map((quote) => (
              <RateQuote key={`${popularBase}-${quote}`} base={popularBase} quote={quote} />
            ))}
          </div>
        )}
        {rates.data && (
          <p className="section-source-note">
            All values use the same Frankfurter blended reference source. Observation date:{' '}
            {formatDate(rates.data.date)}.
          </p>
        )}
        {recentPairs.length > 0 && (
          <div className="recent-pair-section">
            <span className="field-label">Recently used pairs</span>
            <div className="recent-pair-list">
              {recentPairs.slice(0, 6).map((pair) => (
                <button
                  key={`${pair.base}-${pair.quote}`}
                  type="button"
                  className="recent-pair-chip"
                  onClick={() => updateSettings({ baseCurrency: pair.base, quoteCurrency: pair.quote })}
                >
                  {pair.base}/{pair.quote}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="dashboard-lower-grid">
        <Card className="dashboard-history-card">
          <CardHeading
            title="USD / PKR history"
            description="A line through published values—missing market observations are not interpolated."
            action={
              <Link to="/history" className="text-link">
                Open analytics <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="range-pills" role="group" aria-label="Historical chart range">
            {[
              { label: '30D', value: 30 },
              { label: '90D', value: 90 },
              { label: '1Y', value: 365 },
            ].map((item) => (
              <button
                type="button"
                key={item.value}
                className={range === item.value ? 'range-pill is-active' : 'range-pill'}
                aria-pressed={range === item.value}
                onClick={() => setRange(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {activeHistory.isLoading && <LoadingState label="Loading historical observations" />}
          {activeHistory.isError && (
            <ErrorState message={activeHistory.error.message} onRetry={() => void activeHistory.refetch()} />
          )}
          {activeHistory.data && activeHistory.data.length > 0 ? (
            <>
              <Suspense fallback={<LoadingState label="Preparing chart" />}>
                <HistoricalSparkline points={activeHistory.data} />
              </Suspense>
              <HistorySnapshot points={activeHistory.data} />
            </>
          ) : (
            activeHistory.data && (
              <EmptyState
                title="No historical observations"
                description="This currency pair has no values in the chosen range."
              />
            )
          )}
        </Card>

        <Card className="dashboard-watchlist-card">
          <CardHeading
            title="Your watchlist"
            description="Locally saved favorite pairs."
            action={
              <Link to="/watchlist" className="icon-action" aria-label="Manage watchlist">
                <Plus size={17} />
              </Link>
            }
          />
          {pairs.length ? (
            <div className="watch-pair-list">
              {pairs.slice(0, 5).map((pair) => (
                <WatchPair key={`${pair.base}-${pair.quote}`} {...pair} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No favorite pairs yet"
              description="Save a pair from the converter or rates page."
              action={
                <Link className="button button-primary button-small" to="/rates">
                  Find a pair
                </Link>
              }
            />
          )}
          <Link to="/watchlist" className="card-inline-link">
            Manage all saved pairs <ArrowRight size={14} />
          </Link>
        </Card>
      </div>

      <details className="section-block quick-tools-section dashboard-more-tools">
        <summary className="section-title-row">
          <div>
            <p className="eyebrow">MORE TOOLS</p>
            <h2>Explore all money tools</h2>
          </div>
          <span className="more-tools-toggle">Show tools</span>
        </summary>
        <div className="tool-card-grid">
          {QUICK_TOOLS.map(({ to, title, description, icon: Icon }, index) => (
            <Link to={to} className="tool-launch-card" key={to} style={{ animationDelay: `${index * 35}ms` }}>
              <span className="tool-launch-icon">
                <Icon size={18} />
              </span>
              <span className="tool-launch-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ArrowUpRight className="tool-launch-arrow" size={16} />
            </Link>
          ))}
        </div>
      </details>

      <div className="dashboard-bottom-note">
        <Clock3 size={15} />
        <span>
          Saved rates keep their original observation dates. Offline values are estimates from the last cache
          and are never labelled current.
        </span>
        <Link to="/privacy">How we handle data</Link>
      </div>
    </div>
  )
}
