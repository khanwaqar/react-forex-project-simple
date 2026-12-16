import { useEffect, useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Save } from 'lucide-react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import {
  Card,
  CardHeading,
  EmptyState,
  InlineNotice,
  PageHeading,
  StatCard,
} from '../../components/ui/Primitives'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { calculateInvoice, calculateLandedCost, calculatePricing } from '../../utils/money/calculations'
import { decimal, positive } from '../../utils/money/decimal'
import { formatCurrency, formatPercent } from '../../utils/money/format'
import type { CurrencyMeta } from '../../types/currency'
import type { SavedCalculation } from '../../types/finance'

const amount = z
  .string()
  .min(1, 'Required')
  .max(36)
  .refine((value) => {
    try {
      return decimal(value).gte(0)
    } catch {
      return false
    }
  }, 'Enter a valid non-negative number.')
const pct = amount.refine((value) => decimal(value).lte(100), 'Percentage must be from 0 to 100.')
const invoiceSchema = z.object({
  invoiceCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  discountPercent: pct,
  taxPercent: pct,
  processingFeePercent: pct,
  fixedFee: amount,
  exchangeRate: z.string().max(36),
  lines: z
    .array(z.object({ description: z.string().max(120), quantity: amount, unitPrice: amount }))
    .min(1)
    .max(50),
})
type InvoiceForm = z.infer<typeof invoiceSchema>
const landedSchema = z.object({
  supplierCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  productCost: amount,
  quantity: amount.refine((value) => decimal(value).gt(0), 'Quantity must be greater than zero.'),
  shipping: amount,
  insurance: amount,
  handling: amount,
  dutyPercent: pct,
  taxPercent: pct,
  exchangeRate: z.string().max(36),
  localTransport: amount,
})
type LandedForm = z.infer<typeof landedSchema>
const pricingSchema = z.object({
  currency: z.string().length(3),
  localCurrency: z.string().length(3),
  unitCost: amount,
  quantity: amount.refine((value) => decimal(value).gt(0), 'Quantity must be greater than zero.'),
  sellingPrice: amount,
  discountPercent: pct,
  sellingFeePercent: pct,
  extraExpenses: amount,
  exchangeRate: z.string().max(36),
})
type PricingForm = z.infer<typeof pricingSchema>
type BusinessTab = 'invoice' | 'landed' | 'pricing'

const DEFAULTS: InvoiceForm = {
  invoiceCurrency: 'USD',
  localCurrency: 'PKR',
  discountPercent: '0',
  taxPercent: '0',
  processingFeePercent: '2',
  fixedFee: '0',
  exchangeRate: '',
  lines: [{ description: 'Service', quantity: '1', unitPrice: '100' }],
}
const LANDED_DEFAULTS: LandedForm = {
  supplierCurrency: 'USD',
  localCurrency: 'PKR',
  productCost: '1000',
  quantity: '20',
  shipping: '100',
  insurance: '10',
  handling: '0',
  dutyPercent: '0',
  taxPercent: '0',
  exchangeRate: '',
  localTransport: '0',
}
const PRICING_DEFAULTS: PricingForm = {
  currency: 'PKR',
  localCurrency: 'PKR',
  unitCost: '1000',
  quantity: '10',
  sellingPrice: '1600',
  discountPercent: '0',
  sellingFeePercent: '2',
  extraExpenses: '0',
  exchangeRate: '',
}

export default function BusinessPage() {
  const [tab, setTab] = useState<BusinessTab>('invoice')
  const [comparisonIds, setComparisonIds] = useState<string[]>([])
  const {
    records,
    save: saveRecord,
    remove: removeRecord,
  } = useLocalRecords<SavedCalculation>('calculations')
  const currencies = useCurrencies()
  const route = useLocation()
  const navigate = useNavigate()
  const requestedScenarioId = new URLSearchParams(route.search).get('scenario')
  const openedScenario = records.find((record) => record.id === requestedScenarioId)
  const selectedTab: BusinessTab =
    openedScenario?.category === 'invoice'
      ? 'invoice'
      : openedScenario?.category === 'landed-cost'
        ? 'landed'
        : openedScenario?.category === 'pricing'
          ? 'pricing'
          : tab
  const saveCalc = async (
    category: SavedCalculation['category'],
    title: string,
    values: Record<string, string>,
  ) => {
    await saveRecord({
      id: crypto.randomUUID(),
      category,
      title,
      values,
      createdAt: new Date().toISOString(),
    })
    if (requestedScenarioId) navigate('/business', { replace: true })
  }
  const currencyList = currencies.data?.filter((item) => item.type === 'currency') ?? []
  const selectTab = (next: BusinessTab) => {
    setTab(next)
    if (requestedScenarioId) navigate('/business', { replace: true })
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="INTERNATIONAL BUSINESS"
        title="Business calculators"
        description="Model invoice proceeds, import landed costs and product profitability using your own inputs. Duties and taxes are never inferred."
      />
      <div className="business-tabs" role="tablist" aria-label="Business calculator">
        <button
          role="tab"
          aria-selected={selectedTab === 'invoice'}
          className={selectedTab === 'invoice' ? 'is-active' : ''}
          onClick={() => selectTab('invoice')}
          type="button"
        >
          Invoice proceeds
        </button>
        <button
          role="tab"
          aria-selected={selectedTab === 'landed'}
          className={selectedTab === 'landed' ? 'is-active' : ''}
          onClick={() => selectTab('landed')}
          type="button"
        >
          Import landed cost
        </button>
        <button
          role="tab"
          aria-selected={selectedTab === 'pricing'}
          className={selectedTab === 'pricing' ? 'is-active' : ''}
          onClick={() => selectTab('pricing')}
          type="button"
        >
          Profit & margin
        </button>
      </div>
      {selectedTab === 'invoice' && (
        <InvoiceCalculator
          currencies={currencyList}
          onSave={(values) => saveCalc('invoice', 'International invoice', values)}
          initial={openedScenario?.category === 'invoice' ? openedScenario : undefined}
        />
      )}
      {selectedTab === 'landed' && (
        <LandedCostCalculator
          currencies={currencyList}
          onSave={(values) => saveCalc('landed-cost', 'Import landed cost', values)}
          initial={openedScenario?.category === 'landed-cost' ? openedScenario : undefined}
        />
      )}
      {selectedTab === 'pricing' && (
        <PricingCalculator
          currencies={currencyList}
          onSave={(values) => saveCalc('pricing', 'Pricing scenario', values)}
          initial={openedScenario?.category === 'pricing' ? openedScenario : undefined}
        />
      )}
      <Card className="saved-scenarios-card">
        <CardHeading
          title="Saved business scenarios"
          description="Saved estimates live in this browser and can be exported in Settings."
        />
        {records.filter((record) => ['invoice', 'landed-cost', 'pricing'].includes(record.category))
          .length ? (
          <div className="saved-scenario-list">
            {records
              .filter((record) => ['invoice', 'landed-cost', 'pricing'].includes(record.category))
              .map((record) => (
                <div className="saved-scenario-row" key={record.id}>
                  {record.category === 'pricing' ? (
                    <label className="scenario-compare-toggle">
                      <input
                        type="checkbox"
                        checked={comparisonIds.includes(record.id)}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked
                          setComparisonIds((selected) =>
                            checked
                              ? [...selected.filter((id) => id !== record.id), record.id].slice(-5)
                              : selected.filter((id) => id !== record.id),
                          )
                        }}
                        aria-label={`Compare ${record.title} at ${record.values.sellingPrice || 'unknown'} ${record.values.currency || ''}`}
                      />
                      <span>
                        <strong>{record.title}</strong>
                        <small>{new Date(record.createdAt).toLocaleString()}</small>
                      </span>
                    </label>
                  ) : (
                    <span className="saved-scenario-title">
                      <strong>{record.title}</strong>
                      <small>{new Date(record.createdAt).toLocaleString()}</small>
                    </span>
                  )}
                  <button
                    className="icon-action danger-action"
                    aria-label={`Delete ${record.title}`}
                    onClick={() => void removeRecord(record.id)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              ))}
          </div>
        ) : (
          <EmptyState
            title="No saved business scenarios"
            description="Save an invoice, landed-cost or pricing estimate to keep it on this device."
          />
        )}
      </Card>
      {comparisonIds.length > 1 && (
        <Card className="pricing-scenario-comparison">
          <CardHeading
            title="Pricing scenario comparison"
            description="Saved input prices, fee assumptions, exchange rates and outputs are compared side by side."
          />
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">Saved business scenario comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Scenario</th>
                  <th scope="col">Price</th>
                  <th scope="col">Discount</th>
                  <th scope="col">Fee</th>
                  <th scope="col">Rate used</th>
                  <th scope="col">Profit</th>
                  <th scope="col">Margin</th>
                </tr>
              </thead>
              <tbody>
                {records
                  .filter((record) => comparisonIds.includes(record.id) && record.category === 'pricing')
                  .map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.title}</strong>
                      </td>
                      <td className="numeric-cell">
                        {record.values.sellingPrice || '—'} {record.values.currency || ''}
                      </td>
                      <td className="numeric-cell">{record.values.discountPercent || '0'}%</td>
                      <td className="numeric-cell">{record.values.sellingFeePercent || '0'}%</td>
                      <td className="numeric-cell">{record.values.exchangeRateUsed || '—'}</td>
                      <td className="numeric-cell">
                        {record.values.profit
                          ? formatCurrency(record.values.profit, record.values.currency || 'USD')
                          : '—'}
                      </td>
                      <td className="numeric-cell">
                        {record.values.marginPercent || '—'}
                        {record.values.marginPercent ? '%' : ''}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

function InvoiceCalculator({
  currencies,
  onSave,
  initial,
}: {
  currencies: CurrencyMeta[]
  onSave: (values: Record<string, string>) => Promise<void>
  initial?: SavedCalculation
}) {
  const form = useForm<InvoiceForm>({
    resolver: zodResolver(invoiceSchema),
    mode: 'onChange',
    defaultValues: DEFAULTS,
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'lines' })
  const values = useWatch({ control: form.control, defaultValue: form.getValues() }) as InvoiceForm
  const resetForm = form.reset
  useEffect(() => {
    if (!initial) return
    let lines = DEFAULTS.lines
    try {
      const parsed = JSON.parse(initial.values.lines || '[]') as InvoiceForm['lines']
      if (Array.isArray(parsed) && parsed.length > 0) lines = parsed
    } catch {
      lines = DEFAULTS.lines
    }
    resetForm({
      ...DEFAULTS,
      ...Object.fromEntries(
        Object.keys(DEFAULTS)
          .filter((key) => key !== 'lines')
          .map((key) => [key, initial.values[key] ?? DEFAULTS[key as keyof InvoiceForm]]),
      ),
      lines,
    } as InvoiceForm)
  }, [initial, resetForm])
  const liveRate = usePairRate(values.invoiceCurrency || 'USD', values.localCurrency || 'PKR')
  const rate = resolveRate(values.exchangeRate, liveRate.data?.rate)
  const invoice = useMemo(() => {
    if (!invoiceSchema.safeParse(values).success) return null
    try {
      return calculateInvoice({
        items: values.lines.map((line) => ({ quantity: line.quantity, unitPrice: line.unitPrice })),
        discountPercent: values.discountPercent,
        taxPercent: values.taxPercent,
        processingFeePercent: values.processingFeePercent,
        fixedFee: values.fixedFee,
        exchangeRate: rate ?? undefined,
      })
    } catch {
      return null
    }
  }, [rate, values])

  async function save() {
    if (!invoice) return
    const valuesToSave = Object.fromEntries(
      Object.entries(form.getValues()).map(([key, value]) => [
        key,
        typeof value === 'string' ? value : JSON.stringify(value),
      ]),
    )
    valuesToSave.netProceeds = invoice.netProceeds.toString()
    await onSave(valuesToSave)
  }

  return (
    <div className="business-tool-grid">
      <Card>
        <CardHeading title="Invoice lines" description="Prices and quantities are in the invoice currency." />
        <form
          className="calculator-form"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          noValidate
        >
          <CurrencySelector
            label="Invoice currency"
            value={values.invoiceCurrency}
            onChange={(code) => form.setValue('invoiceCurrency', code)}
            currencies={currencies}
          />
          <CurrencySelector
            label="Local currency"
            value={values.localCurrency}
            onChange={(code) => form.setValue('localCurrency', code)}
            currencies={currencies}
          />
          {fields.map((field, index) => (
            <div className="invoice-line form-wide" key={field.id}>
              <label className="form-field">
                <span>Description</span>
                <input {...form.register(`lines.${index}.description`)} />
              </label>
              <label className="form-field">
                <span>Quantity</span>
                <input type="text" inputMode="decimal" {...form.register(`lines.${index}.quantity`)} />
              </label>
              <label className="form-field">
                <span>Unit price</span>
                <input type="text" inputMode="decimal" {...form.register(`lines.${index}.unitPrice`)} />
              </label>
              <button
                className="icon-action danger-action"
                type="button"
                aria-label={`Remove invoice line ${index + 1}`}
                disabled={fields.length <= 1}
                onClick={() => remove(index)}
              >
                ×
              </button>
            </div>
          ))}
          <button
            className="button button-outline form-wide"
            type="button"
            onClick={() => append({ description: '', quantity: '1', unitPrice: '0' })}
          >
            <Plus size={14} />
            Add invoice line
          </button>
          <label className="form-field">
            <span>Discount %</span>
            <input type="text" inputMode="decimal" {...form.register('discountPercent')} />
          </label>
          <label className="form-field">
            <span>User-entered tax %</span>
            <input type="text" inputMode="decimal" {...form.register('taxPercent')} />
          </label>
          <label className="form-field">
            <span>Processing fee %</span>
            <input type="text" inputMode="decimal" {...form.register('processingFeePercent')} />
          </label>
          <label className="form-field">
            <span>Fixed fee ({values.invoiceCurrency})</span>
            <input type="text" inputMode="decimal" {...form.register('fixedFee')} />
          </label>
          <label className="form-field">
            <span>Exchange rate override</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder={liveRate.data?.rate || 'Manual rate'}
              {...form.register('exchangeRate')}
            />
          </label>
          <div className="form-field">
            <span>Reference</span>
            <RateSource
              observation={liveRate.data}
              manual={Boolean(values.exchangeRate)}
              cached={liveRate.isStale}
            />
          </div>
          <button className="button button-primary form-wide" type="submit" disabled={!invoice}>
            <Save size={15} />
            Save invoice scenario
          </button>
        </form>
      </Card>
      <InvoiceResult
        invoice={invoice}
        invoiceCurrency={values.invoiceCurrency}
        localCurrency={values.localCurrency}
      />
    </div>
  )
}

function InvoiceResult({
  invoice,
  invoiceCurrency,
  localCurrency,
}: {
  invoice: ReturnType<typeof calculateInvoice> | null
  invoiceCurrency: string
  localCurrency: string
}) {
  return (
    <Card className="calculator-results-card">
      <CardHeading title="Invoice summary" description="Net proceeds after entered fees." />
      {invoice ? (
        <div className="result-stat-list">
          <StatCard label="Subtotal" value={formatCurrency(invoice.subtotal, invoiceCurrency)} />
          <StatCard label="Discount" value={formatCurrency(invoice.discount, invoiceCurrency)} />
          <StatCard label="Tax entered" value={formatCurrency(invoice.tax, invoiceCurrency)} />
          <StatCard label="Invoice total" value={formatCurrency(invoice.invoiceTotal, invoiceCurrency)} />
          <StatCard
            label="Net proceeds estimate"
            value={formatCurrency(invoice.netProceeds, invoiceCurrency)}
            detail={`Processing ${formatCurrency(invoice.processingFee, invoiceCurrency)} + fixed ${formatCurrency(invoice.fixedFee, invoiceCurrency)}`}
          />
          {invoice.convertedNet && (
            <StatCard
              label={`Converted net (${localCurrency})`}
              value={formatCurrency(invoice.convertedNet, localCurrency)}
            />
          )}
        </div>
      ) : (
        <p className="muted-copy">Enter a valid invoice line to see totals.</p>
      )}
    </Card>
  )
}

function LandedCostCalculator({
  currencies,
  onSave,
  initial,
}: {
  currencies: CurrencyMeta[]
  onSave: (values: Record<string, string>) => Promise<void>
  initial?: SavedCalculation
}) {
  const form = useForm<LandedForm>({
    resolver: zodResolver(landedSchema),
    mode: 'onChange',
    defaultValues: LANDED_DEFAULTS,
  })
  const values = useWatch({ control: form.control, defaultValue: form.getValues() }) as LandedForm
  const resetForm = form.reset
  useEffect(() => {
    if (!initial) return
    const restored = Object.fromEntries(
      Object.keys(LANDED_DEFAULTS).map((key) => [
        key,
        initial.values[key] ?? LANDED_DEFAULTS[key as keyof LandedForm],
      ]),
    )
    resetForm(restored as LandedForm)
  }, [initial, resetForm])
  const liveRate = usePairRate(values.supplierCurrency || 'USD', values.localCurrency || 'PKR')
  const rate = resolveRate(values.exchangeRate, liveRate.data?.rate)
  const result = useMemo(() => {
    if (!landedSchema.safeParse(values).success || !rate) return null
    try {
      return calculateLandedCost({ ...values, exchangeRate: rate })
    } catch {
      return null
    }
  }, [rate, values])
  async function save() {
    if (!result) return
    await onSave({
      ...Object.fromEntries(Object.entries(form.getValues()).map(([key, value]) => [key, String(value)])),
      landedTotal: result.localTotal.toString(),
      perUnitLocal: result.perUnitLocal.toString(),
      exchangeRateUsed: rate?.toString() ?? '',
      rateType: values.exchangeRate ? 'manual' : (liveRate.data?.source ?? 'unavailable'),
    })
  }
  return (
    <div className="business-tool-grid">
      <Card>
        <CardHeading
          title="Import assumptions"
          description="Enter all handling, customs duties and taxes yourself."
        />
        <form
          className="calculator-form"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          noValidate
        >
          <CurrencySelector
            label="Supplier currency"
            value={values.supplierCurrency}
            onChange={(code) => form.setValue('supplierCurrency', code)}
            currencies={currencies}
          />
          <CurrencySelector
            label="Local currency"
            value={values.localCurrency}
            onChange={(code) => form.setValue('localCurrency', code)}
            currencies={currencies}
          />
          <label className="form-field">
            <span>Total product purchase</span>
            <input type="text" inputMode="decimal" {...form.register('productCost')} />
          </label>
          <label className="form-field">
            <span>Units purchased</span>
            <input type="text" inputMode="decimal" {...form.register('quantity')} />
          </label>
          <label className="form-field">
            <span>International shipping</span>
            <input type="text" inputMode="decimal" {...form.register('shipping')} />
          </label>
          <label className="form-field">
            <span>Insurance</span>
            <input type="text" inputMode="decimal" {...form.register('insurance')} />
          </label>
          <label className="form-field">
            <span>Handling/other charges</span>
            <input type="text" inputMode="decimal" {...form.register('handling')} />
          </label>
          <label className="form-field">
            <span>Manually entered duties %</span>
            <input type="text" inputMode="decimal" {...form.register('dutyPercent')} />
          </label>
          <label className="form-field">
            <span>Manually entered taxes %</span>
            <input type="text" inputMode="decimal" {...form.register('taxPercent')} />
          </label>
          <label className="form-field">
            <span>Local transport</span>
            <input type="text" inputMode="decimal" {...form.register('localTransport')} />
          </label>
          <label className="form-field">
            <span>Exchange rate override</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder={liveRate.data?.rate || 'Manual rate'}
              {...form.register('exchangeRate')}
            />
          </label>
          <RateSource
            observation={liveRate.data}
            manual={Boolean(values.exchangeRate)}
            cached={liveRate.isStale}
          />
          <button className="button button-primary form-wide" type="submit" disabled={!result}>
            <Save size={15} />
            Save landed-cost scenario
          </button>
        </form>
      </Card>
      <Card className="calculator-results-card">
        <CardHeading title="Landed cost estimate" description="Using only your entered amounts and rates." />
        {result ? (
          <div className="result-stat-list">
            <StatCard
              label="Customs value"
              value={formatCurrency(result.customsBase, values.supplierCurrency)}
              detail="Product + shipping + insurance"
            />
            <StatCard label="Entered duties" value={formatCurrency(result.duty, values.supplierCurrency)} />
            <StatCard label="Entered taxes" value={formatCurrency(result.tax, values.supplierCurrency)} />
            <StatCard
              label="Total supplier-currency cost"
              value={formatCurrency(result.foreignTotal, values.supplierCurrency)}
            />
            <StatCard label="Landed total" value={formatCurrency(result.localTotal, values.localCurrency)} />
            <StatCard
              label="Landed cost per unit"
              value={formatCurrency(result.perUnitLocal, values.localCurrency)}
              detail={`${result.quantity.toString()} units`}
            />
          </div>
        ) : (
          <p className="muted-copy">
            Enter valid amounts and a reference or manually supplied exchange rate.
          </p>
        )}
        <InlineNotice tone="warning">
          No customs duty or tax value is inferred. Verify current classifications and charges with official
          authorities or a qualified customs professional.
        </InlineNotice>
      </Card>
    </div>
  )
}

function PricingCalculator({
  currencies,
  onSave,
  initial,
}: {
  currencies: CurrencyMeta[]
  onSave: (values: Record<string, string>) => Promise<void>
  initial?: SavedCalculation
}) {
  const form = useForm<PricingForm>({
    resolver: zodResolver(pricingSchema),
    mode: 'onChange',
    defaultValues: PRICING_DEFAULTS,
  })
  const values = useWatch({ control: form.control, defaultValue: form.getValues() }) as PricingForm
  const resetForm = form.reset
  useEffect(() => {
    if (!initial) return
    const restored = Object.fromEntries(
      Object.keys(PRICING_DEFAULTS).map((key) => [
        key,
        initial.values[key] ?? PRICING_DEFAULTS[key as keyof PricingForm],
      ]),
    )
    resetForm(restored as PricingForm)
  }, [initial, resetForm])
  const liveRate = usePairRate(values.currency || 'PKR', values.localCurrency || 'PKR')
  const rate = resolveRate(values.exchangeRate, liveRate.data?.rate)
  const result = useMemo(() => {
    if (!pricingSchema.safeParse(values).success) return null
    try {
      return calculatePricing(values)
    } catch {
      return null
    }
  }, [values])
  const convertedProfit = result && rate ? result.profit.mul(rate) : null
  async function save() {
    if (!result) return
    await onSave({
      ...Object.fromEntries(Object.entries(form.getValues()).map(([key, value]) => [key, String(value)])),
      profit: result.profit.toString(),
      netRevenue: result.netRevenue.toString(),
      markupPercent: result.markupPercent?.toString() ?? '',
      marginPercent: result.marginPercent?.toString() ?? '',
      exchangeRateUsed: rate?.toString() ?? '',
      rateType: values.exchangeRate ? 'manual' : (liveRate.data?.source ?? 'unavailable'),
    })
  }
  return (
    <div className="business-tool-grid">
      <Card>
        <CardHeading
          title="Selling assumptions"
          description="Markup and margin are shown as separate measures."
        />
        <form
          className="calculator-form"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          noValidate
        >
          <CurrencySelector
            label="Price/cost currency"
            value={values.currency}
            onChange={(code) => form.setValue('currency', code)}
            currencies={currencies}
          />
          <CurrencySelector
            label="Local reporting currency"
            value={values.localCurrency}
            onChange={(code) => form.setValue('localCurrency', code)}
            currencies={currencies}
          />
          <label className="form-field">
            <span>Unit cost</span>
            <input type="text" inputMode="decimal" {...form.register('unitCost')} />
          </label>
          <label className="form-field">
            <span>Quantity sold</span>
            <input type="text" inputMode="decimal" {...form.register('quantity')} />
          </label>
          <label className="form-field">
            <span>List selling price per unit</span>
            <input type="text" inputMode="decimal" {...form.register('sellingPrice')} />
          </label>
          <label className="form-field">
            <span>Discount %</span>
            <input type="text" inputMode="decimal" {...form.register('discountPercent')} />
          </label>
          <label className="form-field">
            <span>Selling fee %</span>
            <input type="text" inputMode="decimal" {...form.register('sellingFeePercent')} />
          </label>
          <label className="form-field">
            <span>Additional expenses</span>
            <input type="text" inputMode="decimal" {...form.register('extraExpenses')} />
          </label>
          <label className="form-field form-wide">
            <span>Local currency rate override</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder={liveRate.data?.rate || '1'}
              {...form.register('exchangeRate')}
            />
          </label>
          <RateSource
            observation={liveRate.data}
            manual={Boolean(values.exchangeRate)}
            cached={liveRate.isStale}
          />
          <button className="button button-primary form-wide" type="submit" disabled={!result}>
            <Save size={15} />
            Save pricing scenario
          </button>
        </form>
      </Card>
      <Card className="calculator-results-card">
        <CardHeading title="Profit & margin" description="All results are derived from entered values." />
        {result ? (
          <div className="result-stat-list">
            <StatCard
              label="Revenue after discount"
              value={formatCurrency(result.revenue, values.currency)}
              detail="Before selling fees"
            />
            <StatCard
              label="Net revenue after fees"
              value={formatCurrency(result.netRevenue, values.currency)}
            />
            <StatCard
              label="Total cost and expenses"
              value={formatCurrency(result.totalCost, values.currency)}
            />
            <StatCard
              label="Net profit estimate"
              value={formatCurrency(result.profit, values.currency)}
              detail={
                convertedProfit
                  ? `≈ ${formatCurrency(convertedProfit, values.localCurrency)} at ${rate?.toString()}`
                  : 'Local conversion unavailable'
              }
            />
            <StatCard
              label="Markup on cost"
              value={result.markupPercent === null ? '—' : formatPercent(result.markupPercent, 'en', 2)}
              detail="Profit ÷ total cost"
            />
            <StatCard
              label="Profit margin"
              value={result.marginPercent === null ? '—' : formatPercent(result.marginPercent, 'en', 2)}
              detail="Profit ÷ net revenue"
            />
            <StatCard
              label="Break-even list price/unit"
              value={
                result.breakEvenPrice
                  ? formatCurrency(result.breakEvenPrice, values.currency)
                  : 'Not available'
              }
              detail="Includes discount and percentage selling fees"
            />
          </div>
        ) : (
          <p className="muted-copy">Enter valid costs, selling prices and fee assumptions to calculate.</p>
        )}
      </Card>
    </div>
  )
}

function resolveRate(manual: string | undefined, reference: string | undefined) {
  if (manual) {
    try {
      return positive(manual, 'Exchange rate')
    } catch {
      return null
    }
  }
  return reference ? decimal(reference) : null
}
