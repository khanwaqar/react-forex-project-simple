import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Download, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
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
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { useSettingsStore } from '../../stores/settingsStore'
import type { Holding } from '../../types/finance'
import { percentageChange } from '../../utils/money/calculations'
import { decimal, positive } from '../../utils/money/decimal'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { downloadCsv } from '../../utils/csv'
import HoldingsAllocation from './HoldingsAllocation'

const amountField = z
  .string()
  .min(1)
  .max(40)
  .refine((value) => {
    try {
      return decimal(value).gte(0)
    } catch {
      return false
    }
  }, 'Enter a valid non-negative number.')
const schema = z.object({
  currency: z.string().length(3),
  amount: amountField,
  acquisitionDate: z.string().min(10),
  acquisitionRate: amountField.refine((value) => {
    try {
      return positive(value).isPositive()
    } catch {
      return false
    }
  }, 'Acquisition rate must be greater than zero.'),
  notes: z.string().max(1000),
})
type HoldingForm = z.infer<typeof schema>

function HoldingPosition({
  holding,
  onEdit,
  onRemove,
}: {
  holding: Holding
  onEdit: () => void
  onRemove: () => void
}) {
  const query = usePairRate(holding.currency, holding.homeCurrency)
  const currentRate = query.data?.rate
  const currentValue = currentRate ? decimal(holding.amount).mul(currentRate) : null
  const acquisitionCost = decimal(holding.amount).mul(holding.acquisitionRate)
  const change = currentValue ? percentageChange(acquisitionCost, currentValue) : null
  return (
    <tr>
      <td>
        <strong>{holding.currency}</strong>
        <small className="table-secondary">Recorded {formatDate(holding.acquisitionDate)}</small>
      </td>
      <td className="numeric-cell">{holding.amount}</td>
      <td className="numeric-cell">
        {formatCurrency(holding.acquisitionRate, holding.homeCurrency, 'en', false)}
      </td>
      <td className="numeric-cell">
        {currentValue
          ? formatCurrency(currentValue, holding.homeCurrency, 'en', false)
          : query.isLoading
            ? 'Loading…'
            : '—'}
      </td>
      <td className="numeric-cell">
        {change === null ? (
          <span className="no-movement">Unavailable</span>
        ) : (
          <span className={change.isNegative() ? 'movement-negative' : 'movement-positive'}>
            {change.isNegative() ? '−' : '+'}
            {formatPercent(change.abs(), 'en', 2)}
          </span>
        )}
      </td>
      <td className="holding-actions">
        <button
          type="button"
          className="icon-action"
          aria-label={`Edit ${holding.currency} holding`}
          onClick={onEdit}
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          className="icon-action danger-action"
          aria-label={`Remove ${holding.currency} holding`}
          onClick={onRemove}
        >
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  )
}

export default function HoldingsPage() {
  const route = useLocation()
  const navigate = useNavigate()
  const routeHoldingId = new URLSearchParams(route.search).get('holdingId')
  const homeCurrency = useSettingsStore((state) => state.homeCurrency)
  const currencies = useCurrencies()
  const { records, loading, error, save, remove } = useLocalRecords<Holding>('holdings')
  const routeHolding = routeHoldingId ? records.find((record) => record.id === routeHoldingId) : undefined
  const [editingId, setEditingId] = useState<string | null>(null)
  const form = useForm<HoldingForm>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      currency: 'USD',
      amount: '',
      acquisitionDate: new Date().toISOString().slice(0, 10),
      acquisitionRate: '',
      notes: '',
    },
  })
  const current = useWatch({ control: form.control, defaultValue: form.getValues() })
  const reference = usePairRate(current.currency || 'USD', homeCurrency)
  const sameHomeCurrency = records.filter((holding) => holding.homeCurrency === homeCurrency)
  const allocation = useMemo(
    () =>
      records
        .filter((holding) => holding.homeCurrency === homeCurrency)
        .map((holding) => ({
          name: holding.currency,
          value: decimal(holding.amount).mul(holding.acquisitionRate).toNumber(),
        })),
    [homeCurrency, records],
  )

  async function submit(values: HoldingForm) {
    const previous = records.find((holding) => holding.id === editingId)
    const now = new Date().toISOString()
    const record: Holding = {
      id: previous?.id ?? crypto.randomUUID(),
      ...values,
      homeCurrency,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    }
    await save(record)
    setEditingId(null)
    form.reset({
      currency: 'USD',
      amount: '',
      acquisitionDate: new Date().toISOString().slice(0, 10),
      acquisitionRate: '',
      notes: '',
    })
  }

  function startEdit(holding: Holding) {
    setEditingId(holding.id)
    form.reset({
      currency: holding.currency,
      amount: holding.amount,
      acquisitionDate: holding.acquisitionDate,
      acquisitionRate: holding.acquisitionRate,
      notes: holding.notes,
    })
  }

  function addReferenceRate() {
    if (reference.data) form.setValue('acquisitionRate', reference.data.rate, { shouldValidate: true })
  }

  function exportHoldings() {
    downloadCsv(
      'forexpulse-holdings.csv',
      ['Currency', 'Recorded amount', 'Acquisition date', 'Acquisition rate', 'Home currency', 'Notes'],
      records.map((holding) => [
        holding.currency,
        holding.amount,
        holding.acquisitionDate,
        holding.acquisitionRate,
        holding.homeCurrency,
        holding.notes,
      ]),
    )
  }

  const currentTotalAcquisition = sameHomeCurrency.reduce(
    (sum, holding) => sum.plus(decimal(holding.amount).mul(holding.acquisitionRate)),
    decimal(0),
  )

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="LOCAL BALANCE RECORD"
        title="Currency holdings tracker"
        description="Record balances and acquisition assumptions. Values are indicative estimates—not a bank balance, trade history or investment recommendation."
        actions={
          <button
            className="button button-outline"
            type="button"
            onClick={exportHoldings}
            disabled={!records.length}
          >
            <Download size={15} />
            Export holdings
          </button>
        }
      />
      {routeHolding && (
        <Card className="saved-scenario-open-card">
          <CardHeading
            title={`Reopen recorded ${routeHolding.currency} balance`}
            description={`Saved amount ${routeHolding.amount} · acquisition date ${formatDate(routeHolding.acquisitionDate)}.`}
          />
          <button
            className="button button-primary"
            type="button"
            onClick={() => {
              startEdit(routeHolding)
              navigate('/holdings', { replace: true })
            }}
          >
            <Pencil size={14} />
            Edit saved record
          </button>
        </Card>
      )}
      <div className="holdings-top-grid">
        <Card className="holding-entry-card">
          <CardHeading
            title={editingId ? 'Edit recorded balance' : 'Add a balance'}
            description={`Current home currency preference: ${homeCurrency}.`}
          />
          <form className="calculator-form" onSubmit={form.handleSubmit(submit)} noValidate>
            <CurrencySelector
              label="Held currency"
              value={current.currency || 'USD'}
              onChange={(code) => form.setValue('currency', code, { shouldValidate: true })}
              currencies={currencies.data?.filter((item) => item.type === 'currency') ?? []}
            />
            <label className="form-field">
              <span>Amount recorded</span>
              <input type="text" inputMode="decimal" {...form.register('amount')} />
              {form.formState.errors.amount && (
                <small className="field-error">{form.formState.errors.amount.message}</small>
              )}
            </label>
            <label className="form-field">
              <span>Acquisition date</span>
              <input type="date" {...form.register('acquisitionDate')} />
            </label>
            <label className="form-field">
              <span>
                Acquisition rate ({homeCurrency} per 1 {current.currency})
              </span>
              <input type="text" inputMode="decimal" {...form.register('acquisitionRate')} />
              {form.formState.errors.acquisitionRate && (
                <small className="field-error">{form.formState.errors.acquisitionRate.message}</small>
              )}
            </label>
            <button
              type="button"
              className="button button-outline form-wide"
              onClick={addReferenceRate}
              disabled={!reference.data}
            >
              Use latest reference rate ({reference.data?.date || 'unavailable'})
            </button>
            <label className="form-field form-wide">
              <span>Notes (optional)</span>
              <textarea rows={2} {...form.register('notes')} placeholder="Personal bookkeeping note" />
            </label>
            <div className="form-actions form-wide">
              <button type="submit" className="button button-primary" disabled={!form.formState.isValid}>
                <Plus size={15} />
                {editingId ? 'Save changes' : 'Add balance'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    setEditingId(null)
                    form.reset()
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          {reference.isError && (
            <p className="field-note">
              Reference data unavailable; enter the actual acquisition rate from your records.
            </p>
          )}
        </Card>
        <Card className="holdings-summary-card">
          <CardHeading
            title="Recorded portfolio"
            description={`Positions recorded in ${homeCurrency}`}
            action={
              <span className="holdings-summary-icon">
                <Wallet size={18} />
              </span>
            }
          />
          <StatCard
            label="Acquisition-cost total"
            value={formatCurrency(currentTotalAcquisition, homeCurrency)}
            detail="For records with the current home currency"
          />
          <p className="holdings-note">
            Current values are loaded separately per currency pair and retain their individual provider
            observation dates. Holdings are stored only in IndexedDB in this browser.
          </p>
          <HoldingsAllocation data={allocation} currency={homeCurrency} />
        </Card>
      </div>
      {error && <ErrorState message={error} />}
      <Card className="holdings-table-card">
        <CardHeading
          title={`${records.length} recorded position${records.length === 1 ? '' : 's'}`}
          description="Manual acquisition records and current reference valuations are clearly separated."
        />
        {loading && <LoadingState label="Loading local holdings" />}
        {records.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">Recorded currency holdings with indicative current value</caption>
              <thead>
                <tr>
                  <th scope="col">Currency</th>
                  <th scope="col" className="numeric-cell">
                    Amount held
                  </th>
                  <th scope="col" className="numeric-cell">
                    Acquisition rate
                  </th>
                  <th scope="col" className="numeric-cell">
                    Indicative current value
                  </th>
                  <th scope="col" className="numeric-cell">
                    Value change
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((holding) => (
                  <HoldingPosition
                    key={holding.id}
                    holding={holding}
                    onEdit={() => startEdit(holding)}
                    onRemove={() => {
                      if (window.confirm(`Remove recorded ${holding.currency} balance?`))
                        void remove(holding.id)
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          !loading && (
            <EmptyState
              title="No holdings recorded"
              description="Add manually recorded balances to see an indicative value estimate."
            />
          )
        )}
        {records.some((holding) => holding.homeCurrency !== homeCurrency) && (
          <p className="section-source-note">
            The acquisition-cost summary only totals positions recorded in the current home currency. Other
            positions remain listed individually.
          </p>
        )}
      </Card>
      <RateSource observation={reference.data} cached={reference.isStale} />
      <InlineNotice tone="warning">
        This is a personal record and reference valuation, not an account connection, trade record, tax record
        or investment recommendation. No trades can be placed here.
      </InlineNotice>
    </div>
  )
}
