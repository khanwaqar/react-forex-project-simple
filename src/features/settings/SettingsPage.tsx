import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, Check, Database, Download, RotateCcw, Upload } from 'lucide-react'
import type { ValidatedBackup } from '../../services/storage/backup'
import { exportLocalBackup, parseBackupFile, restoreBackup } from '../../services/storage/backup'
import { clearAllLocalData } from '../../services/storage/localDb'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWatchlistStore } from '../../stores/watchlistStore'
import { useAlertsStore } from '../../stores/alertsStore'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { useCurrencies } from '../../hooks/useRates'
import CurrencySelector from '../../components/currency/CurrencySelector'
import type {
  FreelanceScenario,
  Holding,
  RemittanceQuoteRecord,
  SavedCalculation,
  TravelTrip,
} from '../../types/finance'
import { Card, CardHeading, InlineNotice, PageHeading } from '../../components/ui/Primitives'

function saveJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function SettingsPage() {
  const settings = useSettingsStore()
  const currencies = useCurrencies()
  const update = useSettingsStore((state) => state.update)
  const resetSettings = useSettingsStore((state) => state.reset)
  const resetWatchlist = useWatchlistStore((state) => state.reset)
  const resetWatches = useAlertsStore((state) => state.reset)
  const queryClient = useQueryClient()
  const trips = useLocalRecords<TravelTrip>('trips')
  const holdings = useLocalRecords<Holding>('holdings')
  const calculations = useLocalRecords<SavedCalculation>('calculations')
  const quotes = useLocalRecords<RemittanceQuoteRecord>('remittanceQuotes')
  const freelance = useLocalRecords<FreelanceScenario>('freelanceScenarios')
  const [status, setStatus] = useState('')
  const [pendingBackup, setPendingBackup] = useState<ValidatedBackup | null>(null)
  const [importError, setImportError] = useState('')
  const [defaultAmountDraft, setDefaultAmountDraft] = useState(settings.defaultAmount)
  const localRecordCount = useMemo(
    () =>
      trips.records.length +
      holdings.records.length +
      calculations.records.length +
      quotes.records.length +
      freelance.records.length,
    [
      calculations.records.length,
      freelance.records.length,
      holdings.records.length,
      quotes.records.length,
      trips.records.length,
    ],
  )

  async function requestBrowserNotifications() {
    if (!('Notification' in window)) {
      setStatus('This browser does not support browser notifications.')
      return
    }
    const permission = await Notification.requestPermission()
    update({ browserNotifications: permission === 'granted' })
    setStatus(
      permission === 'granted'
        ? 'Browser notifications enabled. Watches are still checked only when requested.'
        : 'Notification permission was not granted.',
    )
  }

  async function exportData() {
    try {
      const backup = await exportLocalBackup()
      saveJson(`forexpulse-backup-${new Date().toISOString().slice(0, 10)}.json`, backup)
      setStatus('A validated ForexPulse backup has been exported.')
    } catch {
      setStatus('Local data could not be exported from browser storage.')
    }
  }

  async function chooseBackup(file?: File) {
    if (!file) return
    setImportError('')
    try {
      setPendingBackup(await parseBackupFile(file))
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'This backup could not be validated.')
    }
  }

  async function applyBackup(replaceExisting: boolean) {
    if (!pendingBackup) return
    try {
      await restoreBackup(pendingBackup, replaceExisting)
      setPendingBackup(null)
      await Promise.all([
        trips.reload(),
        holdings.reload(),
        calculations.reload(),
        quotes.reload(),
        freelance.reload(),
      ])
      setStatus(
        replaceExisting
          ? 'Validated backup restored, replacing previous local records.'
          : 'Validated backup merged into local browser records.',
      )
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Backup restore failed.')
    }
  }

  async function clearData() {
    if (
      !window.confirm(
        'Clear all ForexPulse settings, watches, favorites, cached rates and locally stored financial records from this browser? This cannot be undone.',
      )
    )
      return
    await clearAllLocalData()
    resetSettings()
    resetWatchlist()
    resetWatches()
    queryClient.clear()
    localStorage.removeItem('forexpulse-query-cache-v1')
    window.location.reload()
  }

  function commitDefaultAmount() {
    if (/^\d{1,32}(?:\.\d{0,12})?$/.test(defaultAmountDraft)) update({ defaultAmount: defaultAmountDraft })
    else setDefaultAmountDraft(settings.defaultAmount)
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PREFERENCES & LOCAL DATA"
        title="Settings"
        description="Preferences and financial records are stored in this browser. There is no account sync."
      />
      <div className="settings-grid">
        <Card>
          <CardHeading title="Display preferences" description="Changes are saved locally." />
          <div className="settings-fields">
            <label className="form-field">
              <span>Theme</span>
              <select
                value={settings.theme}
                onChange={(event) => update({ theme: event.target.value as typeof settings.theme })}
              >
                <option value="system">Follow device</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label className="form-field">
              <span>Number locale</span>
              <select
                value={settings.numberLocale}
                onChange={(event) => update({ numberLocale: event.target.value })}
              >
                <option value="en-PK">English (Pakistan)</option>
                <option value="en-US">English (United States)</option>
                <option value="en-GB">English (United Kingdom)</option>
                <option value="de-DE">German (Germany)</option>
                <option value="ar-AE">Arabic (UAE)</option>
              </select>
            </label>
            <CurrencySelector
              label="Default base currency"
              value={settings.baseCurrency}
              onChange={(code) => update({ baseCurrency: code })}
              currencies={currencies.data?.filter((currency) => currency.type === 'currency') ?? []}
            />
            <CurrencySelector
              label="Default quote currency"
              value={settings.quoteCurrency}
              onChange={(code) => update({ quoteCurrency: code })}
              currencies={currencies.data?.filter((currency) => currency.type === 'currency') ?? []}
            />
            <CurrencySelector
              label="Home/reporting currency"
              value={settings.homeCurrency}
              onChange={(code) => update({ homeCurrency: code })}
              currencies={currencies.data?.filter((currency) => currency.type === 'currency') ?? []}
            />
            <label className="form-field">
              <span>Default conversion amount</span>
              <input
                type="text"
                inputMode="decimal"
                value={defaultAmountDraft}
                onChange={(event) => setDefaultAmountDraft(event.target.value)}
                onBlur={commitDefaultAmount}
              />
            </label>
            <label className="settings-checkbox">
              <input
                type="checkbox"
                checked={settings.showCurrencyCode}
                onChange={(event) => update({ showCurrencyCode: event.target.checked })}
              />
              <span>Show ISO currency codes with formatted values</span>
            </label>
          </div>
        </Card>

        <Card>
          <CardHeading
            title="Notifications"
            description="No background scheduler or continuous monitoring is provided."
          />
          <div className="settings-notification-row">
            <span className="settings-notification-icon">
              <Bell size={18} />
            </span>
            <div>
              <strong>
                {settings.browserNotifications
                  ? 'Browser notifications enabled'
                  : 'Browser notifications off'}
              </strong>
              <small>
                Thresholds are checked when you manually request a fresh rate. Notification delivery while the
                app is closed is not promised.
              </small>
            </div>
            <button
              className="button button-outline button-small"
              type="button"
              onClick={() => void requestBrowserNotifications()}
            >
              {settings.browserNotifications ? 'Review permission' : 'Enable'}
            </button>
          </div>
          {status && (
            <p className="inline-confirm" role="status">
              <Check size={14} />
              {status}
            </p>
          )}
        </Card>

        <Card className="settings-data-card">
          <CardHeading
            title="Local financial data"
            description={`${localRecordCount} saved IndexedDB record(s), plus local settings, favorite pairs and alert watches.`}
            action={<Database size={18} />}
          />
          <p className="settings-data-description">
            This browser stores travel budgets, expense details, holdings, saved estimates, remittance quotes,
            favorite pairs and watch thresholds. Data is not uploaded or synchronized. Export a backup before
            clearing browser data or changing devices.
          </p>
          <div className="settings-data-actions">
            <button className="button button-primary" type="button" onClick={() => void exportData()}>
              <Download size={15} />
              Export backup
            </button>
            <label className="button button-outline file-button">
              <Upload size={15} />
              Validate & import
              <input
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  void chooseBackup(event.target.files?.[0])
                  event.currentTarget.value = ''
                }}
              />
            </label>
            <button className="button button-danger" type="button" onClick={() => void clearData()}>
              <RotateCcw size={15} />
              Clear all local data
            </button>
          </div>
          {importError && (
            <p className="field-error" role="alert">
              {importError}
            </p>
          )}
          {status && (
            <p className="inline-confirm" role="status">
              <Check size={14} />
              {status}
            </p>
          )}
        </Card>
      </div>
      {pendingBackup && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="import-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-modal-title"
          >
            <span className="settings-notification-icon">
              <Database size={18} />
            </span>
            <h2 id="backup-modal-title">Import validated backup?</h2>
            <p>
              This file contains {pendingBackup.trips.length} trip(s), {pendingBackup.holdings.length} holding
              record(s), {pendingBackup.calculations.length} saved calculation(s),{' '}
              {pendingBackup.remittanceQuotes.length} quote(s), and {pendingBackup.rateWatches.watches.length}{' '}
              rate watch(es).
            </p>
            <div className="modal-actions">
              <button className="button button-outline" type="button" onClick={() => void applyBackup(false)}>
                Merge into this browser
              </button>
              <button className="button button-danger" type="button" onClick={() => void applyBackup(true)}>
                Replace local data
              </button>
              <button className="text-button" type="button" onClick={() => setPendingBackup(null)}>
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}
      <InlineNotice>
        ForexPulse uses public daily reference-rate data and local-only browser storage. It does not provide
        investment, tax or legal advice and does not execute financial transactions.
      </InlineNotice>
    </div>
  )
}
