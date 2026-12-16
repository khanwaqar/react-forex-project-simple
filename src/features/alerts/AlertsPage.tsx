import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BellRing, CircleCheck, RefreshCw, Trash2 } from 'lucide-react'
import { z } from 'zod'
import CurrencySelector from '../../components/currency/CurrencySelector'
import { Card, CardHeading, EmptyState, InlineNotice, PageHeading } from '../../components/ui/Primitives'
import { useCurrencies, rateKeys } from '../../hooks/useRates'
import { fetchLatestRates } from '../../services/providers/frankfurter'
import { useAlertsStore } from '../../stores/alertsStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { positive } from '../../utils/money/decimal'
import { formatDate } from '../../utils/money/format'
import { triggeredByRate } from '../../utils/money/calculations'
import type { CurrencyWatch, WatchAlertEvent } from '../../types/currency'

const watchInputSchema = z.object({
  base: z.string().length(3),
  quote: z.string().length(3),
  threshold: z
    .string()
    .min(1, 'Enter a threshold.')
    .max(40)
    .refine((value) => {
      try {
        return positive(value, 'Threshold').isPositive()
      } catch {
        return false
      }
    }, 'Enter a valid rate greater than zero.'),
  condition: z.enum(['above', 'below']),
})

export default function AlertsPage() {
  const currencies = useCurrencies()
  const queryClient = useQueryClient()
  const watches = useAlertsStore((state) => state.watches)
  const history = useAlertsStore((state) => state.history)
  const addWatch = useAlertsStore((state) => state.addWatch)
  const removeWatch = useAlertsStore((state) => state.removeWatch)
  const toggleWatch = useAlertsStore((state) => state.toggleWatch)
  const markTriggered = useAlertsStore((state) => state.markTriggered)
  const clearHistory = useAlertsStore((state) => state.clearHistory)
  const browserNotifications = useSettingsStore((state) => state.browserNotifications)
  const [base, setBase] = useState('USD')
  const [quote, setQuote] = useState('PKR')
  const [threshold, setThreshold] = useState('')
  const [condition, setCondition] = useState<'above' | 'below'>('above')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [checking, setChecking] = useState(false)
  const currenciesList = currencies.data?.filter((currency) => currency.type === 'currency') ?? []

  function createWatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = watchInputSchema.safeParse({ base, quote, threshold, condition })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Review the watch details.')
      return
    }
    if (base === quote) {
      setError('Choose two different currencies.')
      return
    }
    const watch: CurrencyWatch = {
      id: crypto.randomUUID(),
      pair: { base, quote },
      threshold: parsed.data.threshold,
      condition,
      enabled: true,
      createdAt: new Date().toISOString(),
    }
    addWatch(watch)
    setThreshold('')
    setError('')
    setFeedback(`${base}/${quote} watch saved on this device.`)
  }

  async function checkWatches() {
    const enabled = watches.filter((watch) => watch.enabled)
    if (!enabled.length) {
      setFeedback('Enable or add a rate watch before checking.')
      return
    }
    setChecking(true)
    setFeedback('Checking the latest available published observations…')
    try {
      const bases = [...new Set(enabled.map((watch) => watch.pair.base))]
      const snapshots = await Promise.all(
        bases.map((currency) =>
          queryClient.fetchQuery({
            queryKey: rateKeys.latest(currency),
            queryFn: ({ signal }) => fetchLatestRates(currency, signal),
            staleTime: 0,
          }),
        ),
      )
      let triggeredCount = 0
      for (const watch of enabled) {
        const snapshot = snapshots.find((item) => item.base === watch.pair.base)
        const rate = snapshot?.rates[watch.pair.quote]
        const date = snapshot?.rateDates[watch.pair.quote] ?? snapshot?.date
        if (!rate || !date || !triggeredByRate(rate, watch.threshold, watch.condition)) continue
        if (watch.lastTriggeredObservation === `${date}:${rate}`) continue
        const event: WatchAlertEvent = {
          id: crypto.randomUUID(),
          watchId: watch.id,
          pair: watch.pair,
          threshold: watch.threshold,
          observedRate: rate,
          rateDate: date,
          triggeredAt: new Date().toISOString(),
        }
        markTriggered(watch.id, event)
        triggeredCount += 1
        const notificationsEnabled =
          browserNotifications && 'Notification' in window && Notification.permission === 'granted'
        if (notificationsEnabled)
          new Notification(`ForexPulse rate watch · ${watch.pair.base}/${watch.pair.quote}`, {
            body: `${rate} on ${formatDate(date)} met your ${watch.condition} ${watch.threshold} threshold.`,
          })
      }
      setFeedback(
        triggeredCount
          ? `${triggeredCount} watch condition${triggeredCount === 1 ? '' : 's'} met. Check the dated event history below.`
          : 'No enabled watch thresholds were met by the retrieved observations.',
      )
    } catch (checkError) {
      setFeedback(
        checkError instanceof Error ? checkError.message : 'Rate watches could not be checked right now.',
      )
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="LOCAL RATE WATCHES"
        title="Set an exchange-rate threshold"
        description="Watches are checked only when you open ForexPulse or select Check now. There is no background polling or guaranteed continuous alert delivery."
        actions={
          <button
            className="button button-primary"
            type="button"
            onClick={() => void checkWatches()}
            disabled={checking || !watches.some((watch) => watch.enabled)}
          >
            <RefreshCw size={15} className={checking ? 'spin' : ''} />
            {checking ? 'Checking…' : 'Check now'}
          </button>
        }
      />
      <Card className="alert-create-card">
        <CardHeading
          title="Create a watch"
          description="The observed rate must cross the threshold using a real provider response."
        />
        <form className="alert-form" onSubmit={createWatch} noValidate>
          <CurrencySelector
            label="Base currency"
            value={base}
            onChange={setBase}
            currencies={currenciesList}
          />
          <CurrencySelector
            label="Quote currency"
            value={quote}
            onChange={setQuote}
            currencies={currenciesList}
          />
          <label className="form-field">
            <span>Condition</span>
            <select
              value={condition}
              onChange={(event) => setCondition(event.target.value as typeof condition)}
            >
              <option value="above">At or above</option>
              <option value="below">At or below</option>
            </select>
          </label>
          <label className="form-field">
            <span>
              Threshold ({quote} per 1 {base})
            </span>
            <input
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              inputMode="decimal"
              placeholder="e.g. 280.00"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'watch-error' : undefined}
            />
          </label>
          <button className="button button-primary alert-submit" type="submit">
            <BellRing size={15} />
            Save watch
          </button>
          {error && (
            <p id="watch-error" className="field-error form-wide" role="alert">
              {error}
            </p>
          )}
        </form>
        {feedback && <InlineNotice tone={checking ? 'info' : 'success'}>{feedback}</InlineNotice>}
        <p className="form-footnote">
          An alert stores the actual provider date and observation. Notifications only appear in-app; browser
          notifications additionally require explicit permission in Settings.
        </p>
      </Card>

      <Card className="rate-watch-list-card">
        <CardHeading
          title="Configured watches"
          description={`${watches.filter((watch) => watch.enabled).length} enabled`}
        />
        {watches.length ? (
          <div className="watch-config-list">
            {watches.map((watch) => (
              <article className={`watch-config-row ${watch.enabled ? '' : 'is-disabled'}`} key={watch.id}>
                <span className="watch-config-icon">
                  <BellRing size={17} />
                </span>
                <div className="watch-config-copy">
                  <strong>
                    {watch.pair.base}/{watch.pair.quote}{' '}
                    {watch.condition === 'above' ? 'at or above' : 'at or below'} {watch.threshold}
                  </strong>
                  <small>
                    Created {formatDate(watch.createdAt.slice(0, 10))}
                    {watch.lastTriggeredAt &&
                      ` · Last matched ${formatDate(watch.lastTriggeredAt.slice(0, 10))}`}
                  </small>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={watch.enabled}
                    onChange={() => toggleWatch(watch.id)}
                    aria-label={`${watch.enabled ? 'Disable' : 'Enable'} ${watch.pair.base}/${watch.pair.quote} watch`}
                  />
                  <span />
                </label>
                <button
                  type="button"
                  className="icon-action danger-action"
                  aria-label={`Delete ${watch.pair.base}/${watch.pair.quote} watch`}
                  onClick={() => removeWatch(watch.id)}
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No rate watches configured"
            description="Set a threshold above, then check it whenever you want a fresh dated observation."
          />
        )}
      </Card>

      <Card className="watch-history-card">
        <CardHeading
          title="Triggered history"
          description="This history stays in the current browser."
          action={
            history.length > 0 && (
              <button type="button" className="text-button" onClick={clearHistory}>
                Clear history
              </button>
            )
          }
        />
        {history.length ? (
          <div className="watch-history-list">
            {history.map((event) => (
              <div key={event.id} className="watch-history-row">
                <CircleCheck size={17} />
                <span>
                  <strong>
                    {event.pair.base}/{event.pair.quote}
                  </strong>
                  <small>
                    {formatDate(event.rateDate)} · observed {event.observedRate} · threshold {event.threshold}
                  </small>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No threshold matches yet"
            description="A watch event appears here only after a Check now response crosses the configured threshold."
          />
        )}
      </Card>
    </div>
  )
}
