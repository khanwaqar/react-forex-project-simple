import { useEffect, useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleDollarSign, Download, Plus, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { calculateRemittance } from '../../utils/money/calculations'
import { decimal, positive } from '../../utils/money/decimal'
import { formatCurrency, formatDate, formatPercent } from '../../utils/money/format'
import { percentageChange } from '../../utils/money/calculations'
import { downloadCsv } from '../../utils/csv'
import type { RemittanceQuoteRecord } from '../../types/finance'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import {
  Card,
  CardHeading,
  EmptyState,
  ErrorState,
  InlineNotice,
  PageHeading,
  StatCard,
} from '../../components/ui/Primitives'

const numberText = z
  .string()
  .min(1, 'Required')
  .max(36)
  .refine((value) => {
    try {
      return decimal(value).gte(0)
    } catch {
      return false
    }
  }, 'Enter a valid zero or positive number.')
const schema = z
  .object({
    amount: numberText,
    base: z.string().length(3),
    quote: z.string().length(3),
    providerLabel: z.string().trim().min(1, 'Enter a quote label.').max(120),
    rate: numberText.refine((value) => {
      try {
        return positive(value).isPositive()
      } catch {
        return false
      }
    }, 'Exchange rate must be greater than zero.'),
    percentageFee: numberText.refine(
      (value) => decimal(value).lte(100),
      'Percentage fee must be from 0 to 100.',
    ),
    fixedFee: numberText,
    feeMode: z.enum(['deduct', 'add']),
    receivingFee: numberText,
  })
  .superRefine((values, context) => {
    try {
      calculateRemittance({
        amount: values.amount,
        rate: values.rate,
        percentageFee: values.percentageFee,
        fixedFee: values.fixedFee,
        feeMode: values.feeMode,
        recipientFee: values.receivingFee,
      })
    } catch (error) {
      context.addIssue({
        code: 'custom',
        path: ['fixedFee'],
        message: error instanceof Error ? error.message : 'Review the transfer fee amounts.',
      })
    }
  })
type QuoteFormValues = z.infer<typeof schema>

function calculateQuote(quote: RemittanceQuoteRecord) {
  try {
    return calculateRemittance({
      amount: quote.sendingAmount,
      rate: quote.quotedRate,
      percentageFee: quote.percentageFee,
      fixedFee: quote.fixedFee,
      feeMode: quote.feeMode,
      recipientFee: quote.receivingFee,
    })
  } catch {
    return null
  }
}

export default function RemittancePage() {
  const currencies = useCurrencies()
  const route = useLocation()
  const navigate = useNavigate()
  const routeQuoteId = new URLSearchParams(route.search).get('quote')
  const { records, save, remove } = useLocalRecords<RemittanceQuoteRecord>('remittanceQuotes')
  const [base, setBase] = useState('USD')
  const [quote, setQuote] = useState('PKR')
  const [savedMessage, setSavedMessage] = useState('')
  const reference = usePairRate(base, quote)
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      amount: '1000',
      base,
      quote,
      providerLabel: '',
      rate: '',
      percentageFee: '0',
      fixedFee: '0',
      feeMode: 'deduct',
      receivingFee: '0',
    },
  })
  const values = useWatch({ control: form.control })
  const currentRate = reference.data?.rate
  const rows = useMemo(
    () =>
      records
        .map((record) => ({ record, result: calculateQuote(record) }))
        .sort((left, right) => right.result?.recipientNet.comparedTo(left.result?.recipientNet ?? 0) ?? 0),
    [records],
  )
  const matchingQuotes = rows.filter(
    ({ record }) =>
      record.sendingCurrency === base &&
      record.receivingCurrency === quote &&
      record.sendingAmount === values.amount,
  )
  const bestRecipient = matchingQuotes.length
    ? matchingQuotes.reduce((best, current) =>
        current.result && best.result && current.result.recipientNet.greaterThan(best.result.recipientNet)
          ? current
          : best,
      ).result?.recipientNet
    : null
  const currencyList = currencies.data?.filter((item) => item.type === 'currency') ?? []
  const routeQuote = routeQuoteId ? records.find((record) => record.id === routeQuoteId) : undefined

  useEffect(() => {
    const params = new URLSearchParams(route.search)
    const from = params.get('from')?.toUpperCase()
    const to = params.get('to')?.toUpperCase()
    const amount = params.get('amount')
    if (!from || !to || !/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return
    setBase(from)
    setQuote(to)
    form.setValue('base', from)
    form.setValue('quote', to)
    if (amount && /^\d{1,32}(?:\.\d{0,12})?$/.test(amount)) form.setValue('amount', amount)
  }, [form, route.search])

  function loadSavedQuote(savedQuote: RemittanceQuoteRecord) {
    setBase(savedQuote.sendingCurrency)
    setQuote(savedQuote.receivingCurrency)
    form.reset({
      amount: savedQuote.sendingAmount,
      base: savedQuote.sendingCurrency,
      quote: savedQuote.receivingCurrency,
      providerLabel: savedQuote.providerLabel,
      rate: savedQuote.quotedRate,
      percentageFee: savedQuote.percentageFee,
      fixedFee: savedQuote.fixedFee,
      feeMode: savedQuote.feeMode,
      receivingFee: savedQuote.receivingFee,
    })
    setSavedMessage('Saved manual quote reopened. Verify its current validity with the provider.')
    navigate('/remittance', { replace: true })
  }

  async function saveQuote(input: QuoteFormValues) {
    const record: RemittanceQuoteRecord = {
      id: crypto.randomUUID(),
      providerLabel: input.providerLabel,
      sendingAmount: input.amount,
      sendingCurrency: input.base,
      receivingCurrency: input.quote,
      quotedRate: positive(input.rate).toString(),
      percentageFee: input.percentageFee,
      fixedFee: input.fixedFee,
      feeMode: input.feeMode,
      receivingFee: input.receivingFee,
      createdAt: new Date().toISOString(),
    }
    await save(record)
    form.setValue('providerLabel', '')
    setSavedMessage('Manual quote saved in this browser. It is not a verified provider offer.')
  }

  function useReferenceRate() {
    if (currentRate) form.setValue('rate', currentRate, { shouldValidate: true })
  }

  function exportQuotes() {
    downloadCsv(
      `forexpulse-remittance-quotes-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Label',
        'Sending amount',
        'Sending currency',
        'Receiving currency',
        'Quoted rate',
        'Percentage fee',
        'Fixed fee',
        'Fee mode',
        'Receiving fee',
        'Recipient net',
        'Rate date',
      ],
      rows.map(({ record, result }) => [
        record.providerLabel,
        record.sendingAmount,
        record.sendingCurrency,
        record.receivingCurrency,
        record.quotedRate,
        record.percentageFee,
        record.fixedFee,
        record.feeMode,
        record.receivingFee,
        result?.recipientNet.toString() ?? '',
        record.createdAt.slice(0, 10),
      ]),
    )
  }

  const liveRateForInputs = values.base === base && values.quote === quote ? currentRate : undefined
  const typedRate = (() => {
    try {
      return values.rate ? positive(values.rate) : null
    } catch {
      return null
    }
  })()
  const preview = (() => {
    if (!values.amount || !typedRate) return null
    try {
      return calculateRemittance({
        amount: values.amount,
        rate: typedRate,
        percentageFee: values.percentageFee || 0,
        fixedFee: values.fixedFee || 0,
        feeMode: values.feeMode || 'deduct',
        recipientFee: values.receivingFee || 0,
      })
    } catch {
      return null
    }
  })()

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="TRANSFER QUOTE COMPARISON"
        title="Compare remittance quotes"
        description="Enter provider quotes you have received. ForexPulse does not fabricate provider pricing or initiate transfers."
        actions={
          <button
            type="button"
            className="button button-outline"
            onClick={exportQuotes}
            disabled={!records.length}
          >
            <Download size={15} />
            Export quotes
          </button>
        }
      />
      {routeQuote && (
        <Card className="saved-scenario-open-card">
          <CardHeading
            title={`Reopen ${routeQuote.providerLabel}`}
            description={`Saved manual quote · ${routeQuote.sendingAmount} ${routeQuote.sendingCurrency} to ${routeQuote.receivingCurrency}. Verify this quote with its source before use.`}
          />
          <button type="button" className="button button-primary" onClick={() => loadSavedQuote(routeQuote)}>
            Load saved quote
          </button>
        </Card>
      )}
      <div className="remittance-summary-row">
        <StatCard
          label="Transfer amount"
          value={`${values.amount || '—'} ${base}`}
          detail={`Receiving currency: ${quote}`}
          icon={<CircleDollarSign size={16} />}
        />
        <StatCard
          label="Reference estimate"
          value={currentRate ? formatCurrency(decimal(values.amount || 0).mul(currentRate), quote) : '—'}
          detail={
            reference.data
              ? `Frankfurter · ${formatDate(reference.data.date)}`
              : 'Reference rate not available'
          }
        />
        <StatCard
          label="Best entered quote"
          value={bestRecipient ? formatCurrency(bestRecipient, quote) : '—'}
          detail={
            matchingQuotes.length
              ? `Across ${matchingQuotes.length} matching quote${matchingQuotes.length === 1 ? '' : 's'}`
              : 'Enter comparable quotes to evaluate'
          }
        />
      </div>
      <Card className="remittance-controls-card">
        <CardHeading
          title="Transfer assumptions"
          description="Compare like-for-like amounts and currencies for a meaningful result."
        />
        <div className="remittance-global-controls">
          <label className="form-field">
            <span>Sending amount</span>
            <input
              type="text"
              inputMode="decimal"
              value={values.amount || ''}
              onChange={(event) => {
                form.setValue('amount', event.target.value, { shouldValidate: true })
                form.setValue('base', base)
                form.setValue('quote', quote)
              }}
            />
          </label>
          <CurrencySelector
            label="Sending currency"
            value={base}
            onChange={(code) => {
              setBase(code)
              form.setValue('base', code)
            }}
            currencies={currencyList}
          />
          <CurrencySelector
            label="Receiving currency"
            value={quote}
            onChange={(code) => {
              setQuote(code)
              form.setValue('quote', code)
            }}
            currencies={currencyList}
          />
        </div>
      </Card>
      <Card className="quote-entry-card">
        <CardHeading
          title="Add a manual quote"
          description="Copy the exact quote and fee terms from a transfer provider or bank."
        />
        <form className="calculator-form remittance-form" onSubmit={form.handleSubmit(saveQuote)} noValidate>
          <label className="form-field form-wide">
            <span>Provider or quote label</span>
            <input
              {...form.register('providerLabel')}
              placeholder="For example, bank app quote, received today"
              aria-invalid={Boolean(form.formState.errors.providerLabel)}
            />
            {form.formState.errors.providerLabel && (
              <small className="field-error">{form.formState.errors.providerLabel.message}</small>
            )}
          </label>
          <label className="form-field">
            <span>
              Quoted rate (1 {base} to {quote})
            </span>
            <input
              type="text"
              inputMode="decimal"
              {...form.register('rate')}
              aria-invalid={Boolean(form.formState.errors.rate)}
            />
            {form.formState.errors.rate && (
              <small className="field-error">{form.formState.errors.rate.message}</small>
            )}
          </label>
          <button
            type="button"
            className="button button-outline use-reference-button"
            onClick={useReferenceRate}
            disabled={!liveRateForInputs}
          >
            Use dated reference rate
          </button>
          <label className="form-field">
            <span>Transfer fee %</span>
            <input type="text" inputMode="decimal" {...form.register('percentageFee')} />
          </label>
          <label className="form-field">
            <span>Fixed fee ({base})</span>
            <input type="text" inputMode="decimal" {...form.register('fixedFee')} />
          </label>
          <label className="form-field">
            <span>Fee charged</span>
            <select {...form.register('feeMode')}>
              <option value="deduct">Deduct from sent amount</option>
              <option value="add">Add on top of sent amount</option>
            </select>
          </label>
          <label className="form-field">
            <span>Additional receiving fee ({quote})</span>
            <input type="text" inputMode="decimal" {...form.register('receivingFee')} />
          </label>
          {preview && (
            <div className="quote-preview form-wide">
              <span>Preview to recipient</span>
              <strong>{formatCurrency(preview.recipientNet, quote)}</strong>
              <small>
                Effective rate {formatCurrency(preview.effectiveRate ?? 0, quote, 'en', false)} per unit paid
              </small>
            </div>
          )}
          <button
            className="button button-primary form-wide"
            type="submit"
            disabled={!form.formState.isValid}
          >
            <Plus size={16} />
            Save this quote
          </button>
        </form>
        {savedMessage && (
          <p className="inline-confirm" role="status">
            {savedMessage}
          </p>
        )}
        <RateSource observation={reference.data} cached={reference.isStale} />
      </Card>

      <Card className="quotes-comparison-card">
        <CardHeading
          title="Saved quote comparison"
          description="Only quotes with the current sending amount and currency pair are compared for best recipient amount."
        />
        {records.length ? (
          <div className="quote-comparison-grid">
            {rows.map(({ record, result }) => {
              const matches =
                record.sendingCurrency === base &&
                record.receivingCurrency === quote &&
                record.sendingAmount === values.amount
              const difference =
                result && currentRate && matches
                  ? result.recipientNet.minus(decimal(record.sendingAmount).mul(currentRate))
                  : null
              const changeFromReference =
                difference && currentRate
                  ? percentageChange(decimal(record.sendingAmount).mul(currentRate), result!.recipientNet)
                  : null
              return (
                <article
                  className={`quote-result-card ${matches && result?.recipientNet.eq(bestRecipient ?? -1) ? 'quote-best' : ''}`}
                  key={record.id}
                >
                  <div className="quote-result-heading">
                    <div>
                      <span className="eyebrow">{matches ? 'COMPARABLE MANUAL QUOTE' : 'SAVED QUOTE'}</span>
                      <h3>{record.providerLabel}</h3>
                    </div>
                    <button
                      type="button"
                      className="icon-action danger-action"
                      aria-label={`Delete ${record.providerLabel} quote`}
                      onClick={() => void remove(record.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {result ? (
                    <>
                      <strong className="quote-recipient-value">
                        {formatCurrency(result.recipientNet, record.receivingCurrency)}
                      </strong>
                      <div className="quote-metrics">
                        <span>
                          Quoted rate<strong>{record.quotedRate}</strong>
                        </span>
                        <span>
                          Total fee<strong>{formatCurrency(result.totalFee, record.sendingCurrency)}</strong>
                        </span>
                        <span>
                          Effective rate
                          <strong>
                            {formatCurrency(result.effectiveRate ?? 0, record.receivingCurrency, 'en', false)}
                          </strong>
                        </span>
                      </div>
                      {matches && difference && changeFromReference && (
                        <p className={difference.isNegative() ? 'movement-negative' : 'movement-positive'}>
                          {difference.isNegative() ? '−' : '+'}
                          {formatCurrency(difference.abs(), quote)} vs reference (
                          {formatPercent(changeFromReference, 'en', 2)})
                        </p>
                      )}
                    </>
                  ) : (
                    <ErrorState message="This quote has invalid amounts or fees." />
                  )}
                  <small>Manually entered · saved {formatDate(record.createdAt.slice(0, 10))}</small>
                  {!matches && (
                    <p className="quote-mismatch-note">
                      Different amount or currency pair; not included in the current best-quote comparison.
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState
            title="No quotes saved"
            description="Add a quote from a provider or bank to compare the final recipient amount."
          />
        )}
      </Card>
      <InlineNotice tone="warning">
        Quotes entered here are user-provided estimates. Bank fees, intermediary fees and final settlement
        amounts may differ. No transfers are initiated.
      </InlineNotice>
    </div>
  )
}
