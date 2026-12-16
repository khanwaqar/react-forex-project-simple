import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { BookMarked, Calculator, Download, Save } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import {
  Card,
  CardHeading,
  ErrorState,
  InlineNotice,
  PageHeading,
  StatCard,
} from '../../components/ui/Primitives'
import RateSource from '../../components/currency/RateSource'
import CurrencySelector from '../../components/currency/CurrencySelector'
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { calculateFreelance } from '../../utils/money/calculations'
import { decimal } from '../../utils/money/decimal'
import { formatCurrency, formatNumber } from '../../utils/money/format'
import type { FreelanceScenario, SavedCalculation } from '../../types/finance'
import { useSettingsStore } from '../../stores/settingsStore'

const numericField = z
  .string()
  .min(1, 'Required')
  .max(36)
  .refine((value) => {
    try {
      return decimal(value).gte(0)
    } catch {
      return false
    }
  }, 'Enter a zero or positive amount using standard decimal notation.')
const percentField = numericField.refine(
  (value) => decimal(value).lte(100),
  'Percentage must be from 0 to 100.',
)
const schema = z.object({
  mode: z.enum(['hourly', 'daily', 'monthly', 'project']),
  amount: numericField,
  hoursPerDay: numericField,
  workDaysPerMonth: numericField,
  platformFeePercent: percentField,
  processingFeePercent: percentField,
  fixedTransferFee: numericField,
  taxPercent: percentField,
  payCurrency: z.string().length(3),
  receiveCurrency: z.string().length(3),
  manualRate: z.string().max(36),
})
type FreelanceValues = z.infer<typeof schema>

export default function FreelancePage() {
  const settings = useFormDefaults()
  const numberLocale = useSettingsStore((state) => state.numberLocale)
  const currencies = useCurrencies()
  const route = useLocation()
  const navigate = useNavigate()
  const routeScenarioId = new URLSearchParams(route.search).get('scenario')
  const [manualMode, setManualMode] = useState(false)
  const [savedNotice, setSavedNotice] = useState('')
  const {
    records: saved,
    save: saveScenario,
    remove: removeScenario,
  } = useLocalRecords<FreelanceScenario>('freelanceScenarios')
  const { save: saveCalculation } = useLocalRecords<SavedCalculation>('calculations')
  const form = useForm<FreelanceValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: settings,
  })
  const values = useWatch({ control: form.control, defaultValue: form.getValues() }) as FreelanceValues
  const payCurrency = values.payCurrency || 'USD'
  const receiveCurrency = values.receiveCurrency || 'PKR'
  const rateQuery = usePairRate(payCurrency, receiveCurrency)
  const isFormValid = schema.safeParse(values).success
  const manualRate = (() => {
    try {
      return decimal(values.manualRate || '')
    } catch {
      return null
    }
  })()
  const effectiveRate = manualMode ? manualRate : rateQuery.data ? decimal(rateQuery.data.rate) : null
  const result = useMemo(() => {
    if (!isFormValid || !effectiveRate || !values.amount) return null
    try {
      return calculateFreelance({
        mode: values.mode,
        amount: values.amount,
        hoursPerDay: values.hoursPerDay,
        workDaysPerMonth: values.workDaysPerMonth,
        platformFeePercent: values.platformFeePercent,
        processingFeePercent: values.processingFeePercent,
        fixedTransferFee: values.fixedTransferFee,
        exchangeRate: effectiveRate,
        taxPercent: values.taxPercent,
      })
    } catch {
      return null
    }
  }, [
    effectiveRate,
    isFormValid,
    values.amount,
    values.fixedTransferFee,
    values.hoursPerDay,
    values.mode,
    values.platformFeePercent,
    values.processingFeePercent,
    values.taxPercent,
    values.workDaysPerMonth,
  ])
  const currencyList = currencies.data?.filter((currency) => currency.type === 'currency') ?? []

  async function onSave(input: FreelanceValues) {
    if (!result) return
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    await saveScenario({
      id,
      name: `${input.mode} · ${formatCurrency(input.amount, input.payCurrency)}`,
      values: { ...input, exchangeRate: effectiveRate!.toString() },
      createdAt: now,
    })
    await saveCalculation({
      id: crypto.randomUUID(),
      category: 'freelance',
      title: `${input.mode} earnings estimate`,
      values: {
        ...input,
        exchangeRate: effectiveRate!.toString(),
        netLocal: result.estimatedAfterTax.toString(),
      },
      createdAt: now,
    })
    setSavedNotice('Scenario saved to this browser.')
  }

  function loadScenario(scenario: FreelanceScenario) {
    const { exchangeRate, ...scenarioValues } = scenario.values
    form.reset({ ...settings, ...scenarioValues } as FreelanceValues)
    if (exchangeRate) form.setValue('manualRate', exchangeRate)
    setManualMode(Boolean(exchangeRate))
    setSavedNotice(`${scenario.name} loaded.`)
  }

  const routeScenario = routeScenarioId ? saved.find((item) => item.id === routeScenarioId) : undefined

  function downloadScenario() {
    if (!result) return
    const blob = new Blob(
      [
        JSON.stringify(
          {
            values,
            result: Object.fromEntries(
              Object.entries(result).map(([key, value]) => [key, value?.toString() ?? null]),
            ),
            providerRate: manualMode ? 'manual' : rateQuery.data,
          } as const,
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `forexpulse-freelance-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="FREELANCER MONEY TOOL"
        title="Estimate your take-home income"
        description="Model international earnings, platform and processing fees, a receiving transfer fee and an optional manually entered tax rate."
      />
      {routeScenario && (
        <Card className="saved-scenario-open-card">
          <CardHeading
            title={`Reopen ${routeScenario.name}`}
            description="This saved scenario is stored locally. Load its saved assumptions into the calculator to review or edit."
            action={<BookMarked size={17} />}
          />
          <button
            className="button button-primary"
            type="button"
            onClick={() => {
              loadScenario(routeScenario)
              navigate('/freelance', { replace: true })
              setSavedNotice(`${routeScenario.name} reopened from local history.`)
            }}
          >
            Load saved assumptions
          </button>
        </Card>
      )}
      <div className="calculator-layout">
        <Card className="calculator-form-card">
          <CardHeading
            title="Income assumptions"
            description="Update any field to see the estimate recalculate."
          />
          <form className="calculator-form" onSubmit={form.handleSubmit(onSave)} noValidate>
            <label className="form-field form-wide">
              <span>Income basis</span>
              <select {...form.register('mode')}>
                <option value="hourly">Hourly rate</option>
                <option value="daily">Daily income</option>
                <option value="monthly">Monthly salary</option>
                <option value="project">Fixed-price project (one project per month for projections)</option>
              </select>
            </label>
            <label className="form-field form-wide">
              <span>
                {values.mode === 'hourly'
                  ? 'Hourly income'
                  : values.mode === 'daily'
                    ? 'Daily income'
                    : values.mode === 'monthly'
                      ? 'Monthly salary'
                      : 'Project amount'}{' '}
                ({payCurrency})
              </span>
              <input
                type="text"
                inputMode="decimal"
                {...form.register('amount')}
                aria-invalid={Boolean(form.formState.errors.amount)}
              />
            </label>
            {form.formState.errors.amount && (
              <p className="field-error form-wide" role="alert">
                {form.formState.errors.amount.message}
              </p>
            )}
            {values.mode === 'hourly' && (
              <label className="form-field">
                <span>Hours per workday</span>
                <input type="text" inputMode="decimal" {...form.register('hoursPerDay')} />
              </label>
            )}
            {(values.mode === 'hourly' || values.mode === 'daily') && (
              <label className="form-field">
                <span>Working days per month</span>
                <input type="text" inputMode="decimal" {...form.register('workDaysPerMonth')} />
              </label>
            )}
            <CurrencySelector
              label="Pay currency"
              value={payCurrency}
              onChange={(code) => form.setValue('payCurrency', code, { shouldValidate: true })}
              currencies={currencyList}
            />
            <CurrencySelector
              label="Receive currency"
              value={receiveCurrency}
              onChange={(code) => form.setValue('receiveCurrency', code, { shouldValidate: true })}
              currencies={currencyList}
            />
            <label className="form-field">
              <span>Platform commission %</span>
              <input type="text" inputMode="decimal" {...form.register('platformFeePercent')} />
            </label>
            <label className="form-field">
              <span>Processing fee %</span>
              <input type="text" inputMode="decimal" {...form.register('processingFeePercent')} />
            </label>
            <label className="form-field">
              <span>Fixed transfer fee ({payCurrency})</span>
              <input type="text" inputMode="decimal" {...form.register('fixedTransferFee')} />
            </label>
            <label className="form-field">
              <span>Optional estimated tax %</span>
              <input type="text" inputMode="decimal" {...form.register('taxPercent')} />
              <small>Enter your own assumption; no statutory tax is calculated.</small>
            </label>
            <div className="manual-rate-toggle form-wide">
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={manualMode}
                  onChange={(event) => setManualMode(event.target.checked)}
                  aria-label="Use a manual exchange rate"
                />
                <span />
              </label>
              <span>Use a manual exchange rate</span>
            </div>
            {manualMode && (
              <label className="form-field form-wide">
                <span>
                  Manual {payCurrency}/{receiveCurrency} exchange rate
                </span>
                <input type="text" inputMode="decimal" {...form.register('manualRate')} />
                <small>Manual rate overrides the published reference estimate for this calculation.</small>
              </label>
            )}
            {rateQuery.isError && !manualMode && (
              <div className="form-wide">
                <ErrorState message={rateQuery.error.message} onRetry={() => void rateQuery.refetch()} />
              </div>
            )}
            <div className="form-actions form-wide">
              <button className="button button-primary" type="submit" disabled={!result}>
                <Save size={15} />
                Save scenario
              </button>
              <button
                className="button button-outline"
                type="button"
                onClick={downloadScenario}
                disabled={!result}
              >
                <Download size={15} />
                Export estimate
              </button>
            </div>
          </form>
        </Card>

        <aside className="calculator-result-stack">
          <Card className="calculator-results-card">
            <CardHeading
              title="Estimated outcome"
              description="For planning only; provider rates and fees can differ."
            />
            {result ? (
              <div className="result-stat-list">
                <StatCard
                  label="Gross monthly projection"
                  value={formatCurrency(result.monthlyProjectionForeign, payCurrency, numberLocale)}
                  detail={`${formatNumber(result.totalMonthlyHours, numberLocale, 1)} modeled hours per month`}
                />
                <StatCard
                  label="Net after listed fees"
                  value={formatCurrency(result.netForeign, payCurrency, numberLocale)}
                  detail={`Platform ${formatCurrency(result.platformFee, payCurrency)} · processing ${formatCurrency(result.processingFee, payCurrency)} · transfer ${formatCurrency(result.transferFee, payCurrency)}`}
                />
                <StatCard
                  label={`Estimated receiving amount (${receiveCurrency})`}
                  value={formatCurrency(result.netLocal, receiveCurrency, numberLocale)}
                  detail={`After entered tax: ${formatCurrency(result.estimatedAfterTax, receiveCurrency, numberLocale)}`}
                />
                <StatCard
                  label="Annualized projection"
                  value={formatCurrency(result.annualProjectionForeign, payCurrency, numberLocale)}
                  detail="Monthly projection × 12; not guaranteed income"
                />
                {result.effectiveHourlyLocal && (
                  <StatCard
                    label="Effective hourly equivalent"
                    value={formatCurrency(result.effectiveHourlyLocal, receiveCurrency, numberLocale)}
                    detail="Net local estimate ÷ modeled hours"
                  />
                )}
              </div>
            ) : (
              <div className="result-placeholder">
                <Calculator size={24} />
                <p>Enter a valid income amount and exchange-rate assumption to see your estimate.</p>
              </div>
            )}
            <RateSource observation={rateQuery.data} manual={manualMode} cached={rateQuery.isStale} />
            {rateQuery.data && (
              <p className="section-source-note">
                Reference rate date: {rateQuery.data.date}. Annual and monthly values depend on the working
                schedule assumptions above.
              </p>
            )}
          </Card>
          <InlineNotice tone="warning">
            This estimate is not a payslip or a tax calculation. Percentages and fees are user-entered; no
            legal, tax or investment advice is provided.
          </InlineNotice>
          <Card>
            <CardHeading title="Saved scenarios" description="Stored only in this browser." />
            {saved.length ? (
              <div className="saved-scenario-list">
                {saved.map((scenario) => (
                  <div className="saved-scenario-row" key={scenario.id}>
                    <button className="text-button" type="button" onClick={() => loadScenario(scenario)}>
                      <BookMarked size={15} />
                      {scenario.name}
                    </button>
                    <button
                      className="icon-action danger-action"
                      type="button"
                      aria-label={`Delete ${scenario.name}`}
                      onClick={() => void removeScenario(scenario.id)}
                    >
                      <span className="sr-only">Delete</span>×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-copy">Saved calculations stay on this device.</p>
            )}
            {savedNotice && (
              <p className="inline-confirm" role="status">
                {savedNotice}
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}

function useFormDefaults() {
  const homeCurrency = useSettingsStore((state) => state.homeCurrency)
  const baseCurrency = useSettingsStore((state) => state.baseCurrency)
  return {
    mode: 'hourly' as const,
    amount: '25',
    hoursPerDay: '8',
    workDaysPerMonth: '20',
    platformFeePercent: '10',
    processingFeePercent: '2.9',
    fixedTransferFee: '0',
    taxPercent: '0',
    payCurrency: baseCurrency || 'USD',
    receiveCurrency: homeCurrency || 'PKR',
    manualRate: '',
  }
}
