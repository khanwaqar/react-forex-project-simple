import { useEffect, useMemo, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowDownUp, Check, Copy, Heart, Link2, PencilLine, RotateCcw, Sparkles } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import type { CurrencyPair } from '../../types/currency'
import type { SavedCalculation } from '../../types/finance'
import { useCurrencies, usePairRate } from '../../hooks/useRates'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWatchlistStore } from '../../stores/watchlistStore'
import { decimal, formatDecimal, minorUnitDigits, positive } from '../../utils/money/decimal'
import { convertAmount } from '../../utils/money/calculations'
import { formatCurrency } from '../../utils/money/format'
import { Link } from 'react-router-dom'
import { announceAction } from '../../utils/feedback'
import { currencyName } from '../../utils/currency'
import CurrencySelector from './CurrencySelector'
import RateSource from './RateSource'
import { ErrorState, InlineNotice } from '../ui/Primitives'

const amountSchema = z
  .string()
  .max(40)
  .refine((value) => value.trim() !== '', 'Enter an amount.')
  .refine((value) => /^\d+(?:\.\d*)?$|^\.\d+$/.test(value.trim()), 'Use digits and a decimal point only.')
  .refine((value) => {
    try {
      return decimal(value, 'Amount').gte(0)
    } catch {
      return false
    }
  }, 'Amount must be zero or greater.')

const conversionSchema = z.object({ sourceAmount: amountSchema, targetAmount: amountSchema })
type ConversionValues = z.infer<typeof conversionSchema>
type EditedSide = 'source' | 'target'

export default function ConverterPanel() {
  const settings = useSettingsStore()
  const updateSettings = useSettingsStore((state) => state.update)
  const pairs = useWatchlistStore((state) => state.pairs)
  const togglePair = useWatchlistStore((state) => state.togglePair)
  const rememberPair = useWatchlistStore((state) => state.rememberPair)
  const { save: saveCalculation } = useLocalRecords<SavedCalculation>('calculations')
  const currenciesQuery = useCurrencies()
  const [manualMode, setManualMode] = useState(false)
  const [manualRate, setManualRate] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const activeSide = useRef<EditedSide>('source')
  const base = settings.baseCurrency
  const quote = settings.quoteCurrency
  const pair: CurrencyPair = { base, quote }
  const rateQuery = usePairRate(base, quote)
  const effectiveRate = useMemo(() => {
    if (manualMode) {
      try {
        return positive(manualRate, 'Manual exchange rate')
      } catch {
        return null
      }
    }
    return rateQuery.data ? decimal(rateQuery.data.rate) : null
  }, [manualMode, manualRate, rateQuery.data])

  const {
    control,
    getValues,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ConversionValues>({
    resolver: zodResolver(conversionSchema),
    mode: 'onChange',
    defaultValues: { sourceAmount: settings.defaultAmount, targetAmount: '' },
  })
  const sourceAmount = useWatch({ control, name: 'sourceAmount' })
  const targetAmount = useWatch({ control, name: 'targetAmount' })
  const currencyList = currenciesQuery.data?.filter((currency) => currency.type === 'currency') ?? []
  const isFavorite = pairs.some((item) => item.base === base && item.quote === quote)
  const sourceError = errors.sourceAmount?.message
  const targetError = errors.targetAmount?.message
  const formattedTarget = useMemo(() => {
    if (!targetAmount) return ''
    try {
      return formatCurrency(targetAmount, quote, settings.numberLocale, settings.showCurrencyCode)
    } catch {
      return ''
    }
  }, [quote, settings.numberLocale, settings.showCurrencyCode, targetAmount])

  function updateSide(side: EditedSide, rawValue: string) {
    activeSide.current = side
    setValue(side === 'source' ? 'sourceAmount' : 'targetAmount', rawValue, { shouldValidate: true })
    if (!effectiveRate) return
    try {
      const amount = decimal(rawValue, side === 'source' ? 'Amount' : 'Converted amount')
      const result = side === 'source' ? amount.mul(effectiveRate) : amount.div(effectiveRate)
      const currency = side === 'source' ? quote : base
      const digits = minorUnitDigits(currency)
      setValue(side === 'source' ? 'targetAmount' : 'sourceAmount', formatDecimal(result, digits), {
        shouldValidate: true,
      })
    } catch {
      setValue(side === 'source' ? 'targetAmount' : 'sourceAmount', '', { shouldValidate: true })
    }
  }

  useEffect(() => {
    if (manualMode) return
    activeSide.current = 'source'
    setValue('targetAmount', '', { shouldValidate: true })
  }, [base, manualMode, quote, setValue])

  useEffect(() => {
    if (!effectiveRate) return
    const values = getValues()
    const side = activeSide.current
    const activeAmount = side === 'source' ? values.sourceAmount : values.targetAmount
    const activeError = side === 'source' ? sourceError : targetError
    if (!activeAmount || activeError) return
    try {
      const amount = decimal(activeAmount)
      const target = side === 'source' ? amount.mul(effectiveRate) : amount.div(effectiveRate)
      const currency = side === 'source' ? quote : base
      setValue(
        side === 'source' ? 'targetAmount' : 'sourceAmount',
        formatDecimal(target, minorUnitDigits(currency)),
        { shouldValidate: true },
      )
    } catch {
      setValue(side === 'source' ? 'targetAmount' : 'sourceAmount', '')
    }
  }, [base, effectiveRate, getValues, quote, setValue, sourceError, targetError])

  useEffect(() => {
    if (rateQuery.data && !manualMode) rememberPair({ base, quote })
  }, [base, manualMode, quote, rateQuery.data, rememberPair])

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const from = query.get('from')
    const to = query.get('to')
    const amount = query.get('amount')
    if (from && to && /^[A-Z]{3}$/i.test(from) && /^[A-Z]{3}$/i.test(to))
      updateSettings({ baseCurrency: from.toUpperCase(), quoteCurrency: to.toUpperCase() })
    if (amount && /^\d{1,32}(?:\.\d{0,12})?$/.test(amount)) setValue('sourceAmount', amount)
    // Read shareable conversion parameters only once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const formattedResult = useMemo(() => {
    if (!sourceAmount || !effectiveRate) return null
    try {
      return formatCurrency(
        convertAmount(sourceAmount, effectiveRate),
        quote,
        settings.numberLocale,
        settings.showCurrencyCode,
      )
    } catch {
      return null
    }
  }, [effectiveRate, quote, settings.numberLocale, settings.showCurrencyCode, sourceAmount])

  async function copyResult() {
    if (!formattedResult) return
    try {
      await navigator.clipboard.writeText(`${sourceAmount} ${base} = ${formattedResult}`)
      setSavedMessage('Conversion copied to clipboard.')
    } catch {
      setSavedMessage('Copy failed. Check clipboard permission and try again.')
    }
  }

  async function saveConversion() {
    if (!formattedResult || !effectiveRate || !sourceAmount) return
    const manual = manualMode
    try {
      await saveCalculation({
        id: crypto.randomUUID(),
        category: 'conversion',
        title: `${sourceAmount} ${base} → ${quote}`,
        values: {
          base,
          quote,
          amount: sourceAmount,
          rate: effectiveRate.toString(),
          result: convertAmount(sourceAmount, effectiveRate).toString(),
          observationDate: manual ? '' : (rateQuery.data?.date ?? ''),
          source: manual ? 'manual' : (rateQuery.data?.source ?? 'Frankfurter daily blended reference'),
          manual: String(manual),
        },
        createdAt: new Date().toISOString(),
      })
      setSavedMessage('Conversion saved in this browser only.')
    } catch {
      setSavedMessage('Could not save conversion. Check browser storage and try again.')
    }
  }

  function shareConversion() {
    const url = new URL(window.location.href)
    url.searchParams.set('from', base)
    url.searchParams.set('to', quote)
    url.searchParams.set('amount', sourceAmount || settings.defaultAmount)
    window.history.replaceState({}, '', url)
    try {
      void navigator.clipboard.writeText(url.toString()).then(
        () => setSavedMessage('Share link copied. It includes the currency pair and amount.'),
        () => setSavedMessage('Could not copy share link. Check clipboard permission and try again.'),
      )
    } catch {
      setSavedMessage('Could not copy share link. Check clipboard permission and try again.')
    }
  }

  function swapCurrencies() {
    activeSide.current = activeSide.current === 'source' ? 'target' : 'source'
    updateSettings({ baseCurrency: quote, quoteCurrency: base })
    setValue('sourceAmount', targetAmount || '')
    setValue('targetAmount', sourceAmount || '')
  }

  function resetConversion() {
    activeSide.current = 'source'
    reset({ sourceAmount: settings.defaultAmount, targetAmount: '' })
    setManualMode(false)
    setManualRate('')
  }

  if (currenciesQuery.isError && !currenciesQuery.data)
    return (
      <ErrorState message={currenciesQuery.error.message} onRetry={() => void currenciesQuery.refetch()} />
    )

  return (
    <section className="converter-card surface-card" aria-label="Currency converter">
      <div className="converter-card-top">
        <div>
          <span className="eyebrow">CONVERT WITH CLARITY</span>
          <h2>Currency converter</h2>
          <p>Indicative reference rates. Not an executable quote.</p>
        </div>
        <div className="converter-top-actions">
          <button
            className={`icon-action ${isFavorite ? 'is-favorite' : ''}`}
            aria-label={isFavorite ? 'Remove favourite pair' : 'Save favourite pair'}
            aria-pressed={isFavorite}
            onClick={() => {
              togglePair(pair)
              announceAction(
                `${isFavorite ? 'Removed' : 'Saved'} ${base}/${quote} ${isFavorite ? 'from' : 'to'} your browser watchlist.`,
              )
            }}
            type="button"
          >
            <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            className="icon-action"
            aria-label="Reset conversion"
            onClick={resetConversion}
            type="button"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div className="converter-input-grid">
        <div className="conversion-field">
          <CurrencySelector
            label="You send"
            value={base}
            onChange={(code) => updateSettings({ baseCurrency: code })}
            currencies={currencyList}
            disabled={currenciesQuery.isLoading}
          />
          <Controller
            control={control}
            name="sourceAmount"
            render={({ field }) => (
              <input
                className="money-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={`${base} amount`}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) => {
                  field.onChange(event)
                  updateSide('source', event.target.value)
                }}
              />
            )}
          />
          <span className="field-error" role="alert">
            {sourceError}
          </span>
        </div>
        <button className="swap-button" type="button" aria-label="Swap currencies" onClick={swapCurrencies}>
          <ArrowDownUp size={18} />
          <span className="sr-only">Swap currencies</span>
        </button>
        <div className="conversion-field">
          <CurrencySelector
            label="You receive"
            value={quote}
            onChange={(code) => updateSettings({ quoteCurrency: code })}
            currencies={currencyList}
            disabled={currenciesQuery.isLoading}
          />
          <Controller
            control={control}
            name="targetAmount"
            render={({ field }) => (
              <input
                className="money-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={`${quote} converted amount`}
                aria-describedby={formattedTarget ? 'formatted-target-preview' : undefined}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) => {
                  field.onChange(event)
                  updateSide('target', event.target.value)
                }}
              />
            )}
          />
          {formattedTarget && (
            <small id="formatted-target-preview" className="formatted-amount-preview">
              Formatted: {formattedTarget}
            </small>
          )}
          <span className="field-error" role="alert">
            {targetError}
          </span>
        </div>
      </div>

      <div className="converter-result-row">
        <div className="result-main">
          <span>Estimated amount</span>
          <strong aria-live="polite">{formattedResult || '—'}</strong>
        </div>
        <div className="result-actions">
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => void copyResult()}
            disabled={!formattedResult}
          >
            <Copy size={14} />
            Copy
          </button>
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => void saveConversion()}
            disabled={!formattedResult}
          >
            <Check size={14} />
            Save
          </button>
          <button type="button" className="button button-outline button-small" onClick={shareConversion}>
            <Link2 size={14} />
            Share
          </button>
        </div>
      </div>
      {savedMessage && (
        <p className="inline-confirm" role="status">
          <Check size={14} />
          {savedMessage}
        </p>
      )}
      {quote === 'PKR' && (
        <div className="converter-pkr-links">
          <Link to="/pakistan">Pakistan rate sources</Link>
          <Link
            to={`/remittance?from=${base}&to=PKR&amount=${encodeURIComponent(sourceAmount || settings.defaultAmount)}`}
          >
            Compare manual remittance quotes
          </Link>
        </div>
      )}

      <div className="rate-detail">
        <div className="rate-equation">
          <span>1 {base}</span>
          <span className="rate-equals">=</span>
          <strong>
            {effectiveRate
              ? formatCurrency(effectiveRate, quote, settings.numberLocale, settings.showCurrencyCode)
              : '—'}
          </strong>
        </div>
        <div className="rate-detail-bottom">
          <RateSource observation={rateQuery.data} manual={manualMode} cached={rateQuery.isStale} />
          {rateQuery.isFetching && <span className="subtle-status">Refreshing reference rate…</span>}
          {rateQuery.isError && !rateQuery.data && (
            <button className="text-button" type="button" onClick={() => void rateQuery.refetch()}>
              Retry rate
            </button>
          )}
        </div>
        {rateQuery.isError && !rateQuery.data && (
          <InlineNotice tone="warning">
            {rateQuery.error.message} You may enter a manual rate; no sample rate is substituted.
          </InlineNotice>
        )}
      </div>

      <div className="manual-rate-row">
        <button
          type="button"
          className="text-button"
          aria-expanded={manualMode}
          onClick={() => setManualMode((value) => !value)}
        >
          <PencilLine size={14} />
          {manualMode ? 'Use provider reference rate' : 'Enter a manual rate'}
        </button>
        {manualMode && (
          <label className="manual-rate-input">
            <span>
              Manual {base}/{quote} rate
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={manualRate}
              onChange={(event) => setManualRate(event.target.value)}
              aria-label="Manual exchange rate"
              placeholder="0.00"
            />
          </label>
        )}
      </div>
      <div className="converter-footnote">
        <Sparkles size={14} />
        <span>
          {currencyName(
            currenciesQuery.data?.find((currency) => currency.code === quote),
            quote,
          )}{' '}
          estimates use a published middle reference rate. Banks and transfer providers may use different
          rates and fees.
        </span>
      </div>
    </section>
  )
}
