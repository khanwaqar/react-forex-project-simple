import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Download, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useLocation } from 'react-router-dom'
import { z } from 'zod'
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
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import type { TravelExpense, TravelTrip } from '../../types/finance'
import { travelBudgetSummary } from '../../utils/money/calculations'
import { decimal, positive } from '../../utils/money/decimal'
import { formatCurrency, formatDate } from '../../utils/money/format'
import { dateDaysAgo } from '../../utils/money/date'
import { downloadCsv } from '../../utils/csv'
import TravelExpensesChart from './TravelExpensesChart'

const amountField = z
  .string()
  .min(1, 'Enter an amount.')
  .max(36)
  .refine((value) => {
    try {
      return decimal(value).gte(0)
    } catch {
      return false
    }
  }, 'Enter a valid non-negative amount.')
const tripSchema = z.object({
  name: z.string().trim().min(1, 'Enter a trip name.').max(120),
  destination: z.string().trim().min(1, 'Enter a destination.').max(120),
  homeCurrency: z.string().length(3),
  destinationCurrency: z.string().length(3),
  budget: amountField,
  manualRate: z.string().max(36),
  startDate: z.string(),
  endDate: z.string(),
})
type TripForm = z.infer<typeof tripSchema>
const expenseSchema = z.object({
  description: z.string().trim().min(1, 'Add a short description.').max(160),
  category: z.string().min(1),
  amount: amountField,
  currency: z.string().length(3),
  planned: z.boolean(),
})
type ExpenseForm = z.infer<typeof expenseSchema>
const CATEGORIES = [
  'Flights',
  'Hotel',
  'Food',
  'Transportation',
  'Shopping',
  'Visa',
  'Tours',
  'Emergency',
  'Other',
]

export default function TravelPage() {
  const {
    records: trips,
    loading,
    error,
    save: saveTrip,
    remove: removeTrip,
  } = useLocalRecords<TravelTrip>('trips')
  const currencies = useCurrencies()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const route = useLocation()
  const [editingTrip, setEditingTrip] = useState(false)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null)
  const routeTripId = new URLSearchParams(route.search).get('tripId')
  const selectedTrip =
    trips.find((trip) => trip.id === selectedId) ??
    trips.find((trip) => trip.id === routeTripId) ??
    trips[0] ??
    null
  const tripForm = useForm<TripForm>({
    resolver: zodResolver(tripSchema),
    mode: 'onChange',
    defaultValues: {
      name: '',
      destination: '',
      homeCurrency: 'PKR',
      destinationCurrency: 'USD',
      budget: '200000',
      manualRate: '',
      startDate: dateDaysAgo(7),
      endDate: dateDaysAgo(0),
    },
  })
  const expenseForm = useForm<ExpenseForm>({
    resolver: zodResolver(expenseSchema),
    mode: 'onChange',
    defaultValues: { description: '', category: 'Food', amount: '', currency: 'PKR', planned: false },
  })
  const tripValues = useWatch({ control: tripForm.control })
  const rateQuery = usePairRate(tripValues.homeCurrency || 'PKR', tripValues.destinationCurrency || 'USD')
  const records = selectedTrip?.expenses ?? []
  const effectiveRate = useMemo(() => {
    const manual = tripValues.manualRate
    if (manual) {
      try {
        return positive(manual, 'Manual exchange rate')
      } catch {
        return null
      }
    }
    return rateQuery.data ? decimal(rateQuery.data.rate) : null
  }, [rateQuery.data, tripValues.manualRate])
  const storedTripRate = useMemo(() => {
    if (!selectedTrip) return effectiveRate
    try {
      return positive(selectedTrip.exchangeRate, 'Saved trip rate')
    } catch {
      return null
    }
  }, [effectiveRate, selectedTrip])
  const tripSummary =
    selectedTrip && storedTripRate
      ? travelBudgetSummary(
          selectedTrip.budget,
          selectedTrip.expenses,
          selectedTrip.homeCurrency,
          selectedTrip.destinationCurrency,
          storedTripRate,
          selectedTrip.startDate && selectedTrip.endDate
            ? Math.max(
                1,
                Math.ceil(
                  (new Date(`${selectedTrip.endDate}T00:00:00Z`).getTime() -
                    new Date(`${selectedTrip.startDate}T00:00:00Z`).getTime()) /
                    86_400_000,
                ) + 1,
              )
            : 1,
        )
      : null
  const categoryTotals =
    selectedTrip && storedTripRate
      ? Object.entries(
          selectedTrip.expenses
            .filter((expense) => !expense.planned)
            .reduce<Record<string, number>>((totals, expense) => {
              const local =
                expense.currency === selectedTrip.homeCurrency
                  ? decimal(expense.amount)
                  : decimal(expense.amount).div(storedTripRate)
              totals[expense.category] = (totals[expense.category] ?? 0) + local.toNumber()
              return totals
            }, {}),
        ).map(([name, value]) => ({ name, value }))
      : []
  const currencyList = currencies.data?.filter((item) => item.type === 'currency') ?? []

  function beginEditTrip(trip: TravelTrip) {
    setSelectedId(trip.id)
    setEditingTrip(true)
    tripForm.reset({
      name: trip.name,
      destination: trip.destination,
      homeCurrency: trip.homeCurrency,
      destinationCurrency: trip.destinationCurrency,
      budget: trip.budget,
      manualRate: trip.rateSource === 'manual' ? trip.exchangeRate : '',
      startDate: trip.startDate ?? '',
      endDate: trip.endDate ?? '',
    })
  }

  async function submitTrip(input: TripForm) {
    const manual = input.manualRate.trim()
    const chosenRate = manual ? positive(manual, 'Manual exchange rate').toString() : rateQuery.data?.rate
    if (!chosenRate) {
      tripForm.setError('manualRate', {
        message: 'A published or manually entered rate is required to save this trip.',
      })
      return
    }
    const existing = editingTrip && selectedTrip ? selectedTrip : null
    const now = new Date().toISOString()
    const trip: TravelTrip = {
      id: existing?.id ?? crypto.randomUUID(),
      name: input.name,
      destination: input.destination,
      homeCurrency: input.homeCurrency,
      destinationCurrency: input.destinationCurrency,
      budget: input.budget,
      exchangeRate: chosenRate,
      rateSource: manual ? 'manual' : rateQuery.data?.source,
      rateDate: manual ? undefined : rateQuery.data?.date,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      expenses: existing?.expenses ?? [],
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await saveTrip(trip)
    setSelectedId(trip.id)
    setEditingTrip(false)
    tripForm.reset({
      name: '',
      destination: '',
      homeCurrency: input.homeCurrency,
      destinationCurrency: input.destinationCurrency,
      budget: '',
      manualRate: '',
      startDate: '',
      endDate: '',
    })
  }

  function editExpense(expense: TravelExpense) {
    setEditingExpenseId(expense.id)
    expenseForm.reset({
      description: expense.description,
      category: expense.category,
      amount: expense.amount,
      currency: expense.currency,
      planned: expense.planned,
    })
  }

  async function saveExpense(input: ExpenseForm) {
    if (!selectedTrip) return
    const now = new Date().toISOString()
    const previous = selectedTrip.expenses.find((expense) => expense.id === editingExpenseId)
    const expense: TravelExpense = {
      id: previous?.id ?? crypto.randomUUID(),
      ...input,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    }
    await saveTrip({
      ...selectedTrip,
      expenses: previous
        ? selectedTrip.expenses.map((item) => (item.id === previous.id ? expense : item))
        : [expense, ...selectedTrip.expenses],
      updatedAt: now,
    })
    setEditingExpenseId(null)
    expenseForm.reset({
      description: '',
      category: 'Food',
      amount: '',
      currency: selectedTrip.homeCurrency,
      planned: false,
    })
  }

  async function deleteExpense(id: string) {
    if (!selectedTrip) return
    await saveTrip({
      ...selectedTrip,
      expenses: selectedTrip.expenses.filter((item) => item.id !== id),
      updatedAt: new Date().toISOString(),
    })
  }

  async function exportTrip() {
    if (!selectedTrip) return
    downloadCsv(
      `forexpulse-trip-${selectedTrip.id}.csv`,
      ['Date', 'Description', 'Category', 'Type', 'Amount', 'Currency'],
      selectedTrip.expenses.map((expense) => [
        expense.createdAt.slice(0, 10),
        expense.description,
        expense.category,
        expense.planned ? 'Planned' : 'Actual',
        expense.amount,
        expense.currency,
      ]),
    )
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="LOCAL TRAVEL PLANNER"
        title="Make the exchange part of the plan"
        description="Plan budgets and track planned versus actual expenses. Trips and transactions stay in this browser."
        actions={
          selectedTrip && (
            <button className="button button-outline" type="button" onClick={() => void exportTrip()}>
              <Download size={15} />
              Export trip
            </button>
          )
        }
      />
      {error && <ErrorState message={error} />}
      <div className="travel-layout-grid">
        <aside className="travel-sidebar">
          <Card className="travel-trip-list">
            <CardHeading title="Your trips" description={`${trips.length} saved locally`} />
            <button
              type="button"
              className="button button-outline button-small"
              onClick={() => {
                setEditingTrip(false)
                setSelectedId(null)
                tripForm.reset({
                  name: '',
                  destination: '',
                  homeCurrency: 'PKR',
                  destinationCurrency: 'USD',
                  budget: '200000',
                  manualRate: '',
                  startDate: '',
                  endDate: '',
                })
              }}
            >
              <Plus size={14} />
              New trip
            </button>
            {loading && <LoadingState label="Loading local trips" />}
            {trips.map((trip) => (
              <button
                type="button"
                key={trip.id}
                className={`trip-list-item ${selectedTrip?.id === trip.id ? 'is-selected' : ''}`}
                onClick={() => {
                  setSelectedId(trip.id)
                  setEditingTrip(false)
                }}
              >
                <MapPin size={16} />
                <span>
                  <strong>{trip.name}</strong>
                  <small>
                    {trip.destination} · {trip.homeCurrency}
                  </small>
                </span>
              </button>
            ))}
            {!loading && trips.length === 0 && (
              <p className="muted-copy">Create a trip to start tracking a budget.</p>
            )}
          </Card>
          {selectedTrip && (
            <Card className="selected-trip-actions">
              <CardHeading title="Trip settings" />
              <button
                className="button button-outline button-small"
                type="button"
                onClick={() => beginEditTrip(selectedTrip)}
              >
                <Pencil size={14} />
                Edit trip
              </button>
              <button
                className="button button-danger button-small"
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete ${selectedTrip.name} and its expenses?`)) {
                    void removeTrip(selectedTrip.id)
                    setSelectedId(null)
                  }
                }}
              >
                <Trash2 size={14} />
                Delete trip
              </button>
            </Card>
          )}
        </aside>

        <div className="travel-main-column">
          {(!selectedTrip || editingTrip) && (
            <Card className="trip-create-card">
              <CardHeading
                title={editingTrip ? 'Edit trip' : 'Create a travel budget'}
                description="Set a budget and enter a published or manual planning rate."
              />
              <form className="calculator-form" onSubmit={tripForm.handleSubmit(submitTrip)} noValidate>
                <label className="form-field">
                  <span>Trip name</span>
                  <input {...tripForm.register('name')} placeholder="Summer visit" />
                  {tripForm.formState.errors.name && (
                    <small className="field-error">{tripForm.formState.errors.name.message}</small>
                  )}
                </label>
                <label className="form-field">
                  <span>Destination</span>
                  <input {...tripForm.register('destination')} placeholder="Istanbul" />
                </label>
                <CurrencySelector
                  label="Home currency"
                  value={tripValues.homeCurrency || 'PKR'}
                  onChange={(code) => tripForm.setValue('homeCurrency', code, { shouldValidate: true })}
                  currencies={currencyList}
                />
                <CurrencySelector
                  label="Destination currency"
                  value={tripValues.destinationCurrency || 'USD'}
                  onChange={(code) =>
                    tripForm.setValue('destinationCurrency', code, { shouldValidate: true })
                  }
                  currencies={currencyList}
                />
                <label className="form-field">
                  <span>Budget ({tripValues.homeCurrency})</span>
                  <input type="text" inputMode="decimal" {...tripForm.register('budget')} />
                </label>
                <label className="form-field">
                  <span>Home → destination rate</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={rateQuery.data?.rate || 'Manual rate'}
                    {...tripForm.register('manualRate')}
                  />
                  <small>
                    {rateQuery.data
                      ? `Reference ${rateQuery.data.rate} · ${formatDate(rateQuery.data.date)}`
                      : 'Enter your own quote when reference data is unavailable.'}
                  </small>
                </label>
                <label className="form-field">
                  <span>Start date</span>
                  <input type="date" {...tripForm.register('startDate')} />
                </label>
                <label className="form-field">
                  <span>End date</span>
                  <input type="date" min={tripValues.startDate} {...tripForm.register('endDate')} />
                </label>
                <div className="form-actions form-wide">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={!tripForm.formState.isValid || (!rateQuery.data && !tripValues.manualRate)}
                  >
                    <Check size={15} />
                    {editingTrip ? 'Save trip' : 'Create trip'}
                  </button>
                  {editingTrip && (
                    <button
                      className="button button-outline"
                      type="button"
                      onClick={() => setEditingTrip(false)}
                    >
                      <X size={15} />
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </Card>
          )}

          {selectedTrip && !editingTrip && (
            <>
              <div className="section-title-row travel-trip-heading">
                <div>
                  <p className="eyebrow">{selectedTrip.destination.toUpperCase()}</p>
                  <h2>{selectedTrip.name}</h2>
                  <p>
                    {selectedTrip.startDate && selectedTrip.endDate
                      ? `${formatDate(selectedTrip.startDate)} — ${formatDate(selectedTrip.endDate)}`
                      : 'Trip dates not set'}{' '}
                    · {selectedTrip.homeCurrency} / {selectedTrip.destinationCurrency}
                  </p>
                </div>
              </div>
              {tripSummary ? (
                <div className="stats-grid travel-stats">
                  <StatCard
                    label="Planned budget"
                    value={formatCurrency(tripSummary.budget, selectedTrip.homeCurrency)}
                    detail="Home currency"
                  />
                  <StatCard
                    label="Actual spent"
                    value={formatCurrency(tripSummary.actualSpent, selectedTrip.homeCurrency)}
                    detail={`${formatCurrency(tripSummary.spentInDestination, selectedTrip.destinationCurrency)} equivalent`}
                  />
                  <StatCard
                    label="Remaining"
                    value={formatCurrency(tripSummary.remaining, selectedTrip.homeCurrency)}
                    detail={tripSummary.remaining.isNegative() ? 'Over planned budget' : 'Available budget'}
                  />
                  <StatCard
                    label="Planned expenses"
                    value={formatCurrency(tripSummary.planned, selectedTrip.homeCurrency)}
                    detail={`${selectedTrip.expenses.filter((item) => item.planned).length} future item(s)`}
                  />
                </div>
              ) : (
                <InlineNotice tone="warning">
                  The trip's rate is unavailable or invalid. Edit the trip and enter a manual rate to review
                  converted totals.
                </InlineNotice>
              )}
              <div className="travel-details-grid">
                <Card>
                  <CardHeading
                    title="Add or edit an expense"
                    description="Mark estimated expenses as planned and transactions already paid as actual."
                  />
                  <form
                    className="calculator-form expense-form"
                    onSubmit={expenseForm.handleSubmit(saveExpense)}
                    noValidate
                  >
                    <label className="form-field form-wide">
                      <span>Description</span>
                      <input {...expenseForm.register('description')} placeholder="Flight, hotel, dinner…" />
                      {expenseForm.formState.errors.description && (
                        <small className="field-error">
                          {expenseForm.formState.errors.description.message}
                        </small>
                      )}
                    </label>
                    <label className="form-field">
                      <span>Category</span>
                      <select {...expenseForm.register('category')}>
                        {CATEGORIES.map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Amount</span>
                      <input type="text" inputMode="decimal" {...expenseForm.register('amount')} />
                    </label>
                    <label className="form-field">
                      <span>Currency</span>
                      <select {...expenseForm.register('currency')}>
                        <option value={selectedTrip.homeCurrency}>{selectedTrip.homeCurrency} · home</option>
                        <option value={selectedTrip.destinationCurrency}>
                          {selectedTrip.destinationCurrency} · destination
                        </option>
                      </select>
                    </label>
                    <label className="planned-expense-toggle">
                      <input type="checkbox" {...expenseForm.register('planned')} />
                      <span>Planned estimate (not spent yet)</span>
                    </label>
                    <div className="form-actions form-wide">
                      <button
                        className="button button-primary"
                        type="submit"
                        disabled={!expenseForm.formState.isValid}
                      >
                        <Plus size={15} />
                        {editingExpenseId ? 'Update expense' : 'Add expense'}
                      </button>
                      {editingExpenseId && (
                        <button
                          type="button"
                          className="button button-outline"
                          onClick={() => {
                            setEditingExpenseId(null)
                            expenseForm.reset({
                              description: '',
                              category: 'Food',
                              amount: '',
                              currency: selectedTrip.homeCurrency,
                              planned: false,
                            })
                          }}
                        >
                          <X size={15} />
                          Cancel edit
                        </button>
                      )}
                    </div>
                  </form>
                </Card>
                <Card className="travel-allocation-card">
                  <CardHeading
                    title="Actual spend by category"
                    description={`Converted to ${selectedTrip.homeCurrency} using the trip's stored rate.`}
                  />
                  <TravelExpensesChart data={categoryTotals} currency={selectedTrip.homeCurrency} />
                  {selectedTrip.rateSource === 'manual' ? (
                    <RateSource manual />
                  ) : (
                    <p className="section-source-note">
                      Stored rate {selectedTrip.exchangeRate} ·{' '}
                      {selectedTrip.rateDate
                        ? formatDate(selectedTrip.rateDate)
                        : 'provider date not recorded'}
                    </p>
                  )}
                </Card>
              </div>
              <Card className="expense-table-card">
                <CardHeading
                  title="Trip expenses"
                  description="Planned entries are kept separate from actual spend."
                />
                {records.length ? (
                  <div className="table-scroll">
                    <table className="data-table">
                      <caption className="sr-only">Planned and actual trip expenses</caption>
                      <thead>
                        <tr>
                          <th>Description</th>
                          <th>Category</th>
                          <th>Type</th>
                          <th>Amount</th>
                          <th>Date added</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {selectedTrip.expenses.map((expense) => (
                          <tr key={expense.id}>
                            <td>
                              <strong>{expense.description}</strong>
                            </td>
                            <td>{expense.category}</td>
                            <td>
                              <span className={expense.planned ? 'status-tag' : 'status-tag status-actual'}>
                                {expense.planned ? 'Planned' : 'Actual'}
                              </span>
                            </td>
                            <td>{formatCurrency(expense.amount, expense.currency)}</td>
                            <td>{formatDate(expense.createdAt.slice(0, 10))}</td>
                            <td>
                              <button
                                type="button"
                                className="icon-action"
                                onClick={() => editExpense(expense)}
                                aria-label={`Edit ${expense.description}`}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-action danger-action"
                                onClick={() => void deleteExpense(expense.id)}
                                aria-label={`Delete ${expense.description}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    title="No expenses added"
                    description="Add planned estimates or actual transactions to see a budget breakdown."
                  />
                )}
              </Card>
            </>
          )}
        </div>
      </div>
      <InlineNotice>
        Trip names, expense details and budgets are stored in this browser's IndexedDB and are not
        synchronized. Export a backup before clearing browser data.
      </InlineNotice>
    </div>
  )
}
