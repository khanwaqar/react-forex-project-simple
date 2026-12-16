import { lazy, Suspense } from 'react'
import { ArrowRight, Building2, ExternalLink, Landmark, MapPinned } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingState,
  PageHeading,
} from '../../components/ui/Primitives'
import RateSource from '../../components/currency/RateSource'
import { useHistoricalRates, usePairRate, useSbpRate } from '../../hooks/useRates'
import { useSettingsStore } from '../../stores/settingsStore'
import { dateDaysAgo, daysBetween, isoToday } from '../../utils/money/date'
import { formatCurrency, formatDate } from '../../utils/money/format'

const RateHistoryChart = lazy(() => import('../../components/charts/RateHistoryChart'))
const PAIRS = [
  { base: 'USD', quote: 'PKR', label: 'US Dollar' },
  { base: 'GBP', quote: 'PKR', label: 'British Pound' },
  { base: 'EUR', quote: 'PKR', label: 'Euro' },
  { base: 'SAR', quote: 'PKR', label: 'Saudi Riyal' },
  { base: 'AED', quote: 'PKR', label: 'UAE Dirham' },
  { base: 'AFN', quote: 'PKR', label: 'Afghan Afghani' },
]

function PakistanRateCard({ pair }: { pair: (typeof PAIRS)[number] }) {
  const query = usePairRate(pair.base, pair.quote)
  return (
    <article className="pakistan-rate-card">
      <div>
        <span className="eyebrow">{pair.label}</span>
        <h3>
          {pair.base}
          <span>/</span>
          {pair.quote}
        </h3>
      </div>
      <strong>
        {query.data
          ? formatCurrency(query.data.rate, pair.quote, 'en', false)
          : query.isLoading
            ? 'Loading…'
            : '—'}
      </strong>
      <small>
        {query.data
          ? `Reference date ${formatDate(query.data.date)}`
          : query.isError
            ? 'No current provider observation'
            : 'Daily reference rate'}
      </small>
    </article>
  )
}

export default function PakistanPage() {
  const update = useSettingsStore((state) => state.update)
  const sbp = useSbpRate('USD', 'PKR')
  const blended = usePairRate('USD', 'PKR')
  const history = useHistoricalRates('USD', 'PKR', dateDaysAgo(89), isoToday())
  const points = history.data ?? []
  const sbpLagDays =
    sbp.data && blended.data ? Math.max(0, daysBetween(sbp.data.date, blended.data.date) - 1) : null

  function openConverter(base: string, quote: string) {
    update({ baseCurrency: base, quoteCurrency: quote })
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PAKISTAN CURRENCY HUB"
        title="Currency references for Pakistan"
        description="Explore PKR reference rates with careful source labels. Bank, remittance and open-market customer quotes may differ."
        actions={
          <Link className="button button-primary" to="/" onClick={() => openConverter('USD', 'PKR')}>
            Convert USD → PKR <ArrowRight size={15} />
          </Link>
        }
      />
      <section className="pakistan-rate-grid">
        {PAIRS.map((pair) => (
          <PakistanRateCard key={pair.base} pair={pair} />
        ))}
      </section>
      <div className="pakistan-info-grid">
        <Card className="pakistan-sbp-card">
          <CardHeading
            title="SBP-sourced observation"
            description="A provider-specific dataset, shown separately from the blended reference rate."
            action={
              <span className="sbp-mark">
                <Landmark size={17} />
              </span>
            }
          />
          {sbp.isLoading && <LoadingState label="Loading SBP source observation" />}
          {sbp.isError && <ErrorState message={sbp.error.message} onRetry={() => void sbp.refetch()} />}
          {sbp.data && (
            <>
              <div className="sbp-value">
                <div>
                  <span>USD / PKR</span>
                  <strong>{formatCurrency(sbp.data.rate, 'PKR', 'en', false)}</strong>
                </div>
                <span className="source-type-label">SBP provider series</span>
              </div>
              <RateSource observation={sbp.data} cached={sbp.isStale} />
              <p className="summary-note">
                This value is sourced from the Frankfurter SBP provider route. The source can publish in
                batches; check the date above and the official SBP page before using it for reporting.
              </p>
            </>
          )}
          <a
            className="card-inline-link"
            href="https://www.sbp.org.pk/ecodata/index2.asp"
            target="_blank"
            rel="noreferrer"
          >
            Open State Bank of Pakistan exchange-rate data <ExternalLink size={14} />
          </a>
        </Card>
        <Card className="pakistan-method-card">
          <CardHeading
            title="Know what a rate represents"
            description="Reference values are not customer transaction prices."
          />
          <div className="rate-type-list">
            <div>
              <span className="rate-type-icon">
                <Building2 size={16} />
              </span>
              <span>
                <strong>International reference</strong>
                <small>Frankfurter blended estimate from dated central-bank and official data sources.</small>
              </span>
            </div>
            <div>
              <span className="rate-type-icon">
                <Landmark size={16} />
              </span>
              <span>
                <strong>SBP provider observation</strong>
                <small>
                  A separate published source series surfaced by Frankfurter; may be older than the latest
                  blended value.
                </small>
              </span>
            </div>
            <div>
              <span className="rate-type-icon">
                <MapPinned size={16} />
              </span>
              <span>
                <strong>Bank / open-market quote</strong>
                <small>
                  Not automatically available here. Enter a verified manual quote in the remittance tool.
                </small>
              </span>
            </div>
          </div>
          <Link className="card-inline-link" to="/remittance">
            Compare your entered transfer quotes <ArrowRight size={14} />
          </Link>
        </Card>
      </div>
      <Card className="pakistan-history-card">
        <CardHeading
          title="USD / PKR reference history"
          description="Actual returned observations from Frankfurter; no market values are interpolated."
          action={
            <Link to="/history" className="text-link">
              More history <ArrowRight size={14} />
            </Link>
          }
        />
        {history.isLoading && <LoadingState label="Loading USD/PKR history" />}
        {history.isError && (
          <ErrorState message={history.error.message} onRetry={() => void history.refetch()} />
        )}
        {points.length ? (
          <Suspense fallback={<LoadingState label="Preparing history chart" />}>
            <RateHistoryChart
              data={points.map((point) => ({ date: point.date, rate: Number(point.rate) }))}
              lines={[{ key: 'rate', label: 'USD/PKR', color: '#10b981' }]}
            />
          </Suspense>
        ) : (
          !history.isLoading && (
            <EmptyState
              title="No dated observations"
              description="Historical values are not available for this selected pair and period."
            />
          )
        )}
        <p className="section-source-note">
          {sbp.data && blended.data
            ? `SBP observation ${formatDate(sbp.data.date)} · blended reference ${formatDate(blended.data.date)}${sbpLagDays ? ` · SBP source is ${sbpLagDays} calendar days older` : ''}.`
            : 'Provider publication dates can differ; current values retain their source dates.'}{' '}
          Publication availability and source timing can change.
        </p>
      </Card>
      <InlineNotice tone="warning">
        ForexPulse does not label international reference rates as official Pakistani interbank, bank customer
        buying/selling or open-market quotes. This hub provides information, not financial advice.
      </InlineNotice>
    </div>
  )
}
