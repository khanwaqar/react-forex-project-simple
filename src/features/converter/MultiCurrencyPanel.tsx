import { useQueries } from '@tanstack/react-query'
import { Copy, Plus, X } from 'lucide-react'
import { useState } from 'react'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import { Card, CardHeading, EmptyState, InlineNotice, LoadingState } from '../../components/ui/Primitives'
import { useCurrencies, rateKeys } from '../../hooks/useRates'
import { fetchPairRate } from '../../services/providers/frankfurter'
import { useSettingsStore } from '../../stores/settingsStore'
import { currencyFlag, currencyName } from '../../utils/currency'
import { convertAmount } from '../../utils/money/calculations'
import { decimal } from '../../utils/money/decimal'
import { formatCurrency } from '../../utils/money/format'
import { downloadCsv } from '../../utils/csv'

export default function MultiCurrencyPanel() {
  const settings = useSettingsStore()
  const update = useSettingsStore((state) => state.update)
  const currencies = useCurrencies()
  const [amount, setAmount] = useState(settings.defaultAmount)
  const [candidate, setCandidate] = useState('EUR')
  const [copyStatus, setCopyStatus] = useState('')
  const base = settings.baseCurrency
  const quotes = settings.multiCurrencyQuotes.filter((code) => code !== base).slice(0, 5)
  const queries = useQueries({
    queries: quotes.map((quote) => ({
      queryKey: rateKeys.pair(base, quote),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchPairRate(base, quote, signal),
      staleTime: 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      meta: { persist: true },
    })),
  })
  const currencyList = currencies.data?.filter((currency) => currency.type === 'currency') ?? []
  let validAmount = false
  try {
    validAmount = decimal(amount, 'Amount').gte(0)
  } catch {
    validAmount = false
  }

  function addCurrency() {
    if (candidate === base || quotes.includes(candidate) || quotes.length >= 5) return
    update({ multiCurrencyQuotes: [...quotes, candidate] })
  }

  function removeCurrency(code: string) {
    update({ multiCurrencyQuotes: quotes.filter((quote) => quote !== code) })
  }

  async function copyConversions() {
    if (!validAmount) return
    const rows = queries.flatMap((query, index) =>
      query.data
        ? [
            [
              base,
              quotes[index],
              amount,
              convertAmount(amount, query.data.rate).toString(),
              query.data.rate,
              query.data.date,
            ].join('\t'),
          ]
        : [],
    )
    if (!rows.length) return
    try {
      await navigator.clipboard.writeText(['Base\tQuote\tAmount\tConverted\tRate\tDate', ...rows].join('\n'))
      setCopyStatus('Conversions copied.')
    } catch {
      setCopyStatus('Copy failed. Check clipboard permission.')
    }
  }

  function exportConversions() {
    if (!validAmount) return
    downloadCsv(
      `forexpulse-${base.toLowerCase()}-multi-conversion.csv`,
      ['Base', 'Quote', 'Amount', 'Converted amount', 'Rate', 'Observation date', 'Source'],
      queries.flatMap((query, index) =>
        query.data
          ? [
              [
                base,
                quotes[index],
                amount,
                convertAmount(amount, query.data.rate).toString(),
                query.data.rate,
                query.data.date,
                query.data.source,
              ],
            ]
          : [],
      ),
    )
  }

  return (
    <Card className="multi-currency-card">
      <CardHeading
        title="Convert to multiple currencies"
        description="One source amount, up to five individually dated reference rates."
        action={
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => void copyConversions()}
            disabled={!validAmount}
          >
            <Copy size={14} />
            {copyStatus || 'Copy all'}
          </button>
        }
      />
      {copyStatus && (
        <p className="sr-only" role="status">
          {copyStatus}
        </p>
      )}
      <div className="multi-converter-controls">
        <CurrencySelector
          label="Source currency"
          value={base}
          onChange={(code) =>
            update({ baseCurrency: code, multiCurrencyQuotes: quotes.filter((quote) => quote !== code) })
          }
          currencies={currencyList}
        />
        <label className="form-field">
          <span>Source amount</span>
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={!validAmount}
          />
        </label>
        <CurrencySelector
          label="Add conversion"
          value={candidate}
          onChange={setCandidate}
          currencies={currencyList}
          allowedCodes={currencyList
            .filter((currency) => currency.code !== base && !quotes.includes(currency.code))
            .map((currency) => currency.code)}
          disabled={quotes.length >= 5}
        />
        <button
          type="button"
          className="button button-primary multi-add-button"
          onClick={addCurrency}
          disabled={quotes.length >= 5 || candidate === base || quotes.includes(candidate)}
        >
          <Plus size={15} />
          Add
        </button>
      </div>
      {!validAmount && (
        <p className="field-error" role="alert">
          Enter a non-negative decimal amount.
        </p>
      )}
      <div className="multi-currency-results">
        {quotes.map((quote, index) => {
          const query = queries[index]
          if (!query) return null
          const metadata = currencyList.find((currency) => currency.code === quote)
          if (query.isLoading && !query.data)
            return (
              <article className="multi-result-row" key={quote}>
                <LoadingState label={`Loading ${quote}`} />
              </article>
            )
          if (query.isError && !query.data)
            return (
              <article className="multi-result-row multi-result-error" key={quote}>
                <span>{quote}: unavailable</span>
                <button type="button" className="text-button" onClick={() => void query.refetch()}>
                  Retry
                </button>
              </article>
            )
          if (!query.data || !validAmount) return null
          return (
            <article className="multi-result-row" key={quote}>
              <span className="currency-flag" aria-hidden="true">
                {currencyFlag(quote) || '◈'}
              </span>
              <div className="multi-result-copy">
                <strong>
                  {formatCurrency(
                    convertAmount(amount, query.data.rate),
                    quote,
                    settings.numberLocale,
                    settings.showCurrencyCode,
                  )}
                </strong>
                <small>
                  {currencyName(metadata, quote)} · {base}/{quote} {query.data.rate} · {query.data.date}
                </small>
                <RateSource observation={query.data} cached={query.isStale} compact />
              </div>
              <button
                type="button"
                className="icon-action danger-action"
                aria-label={`Remove ${quote} conversion`}
                onClick={() => removeCurrency(quote)}
              >
                <X size={14} />
              </button>
            </article>
          )
        })}
      </div>
      {quotes.length === 0 && (
        <EmptyState
          title="Choose a quote currency"
          description="Add a supported currency to compare conversions from one source amount."
        />
      )}
      <div className="multi-currency-footer">
        <span>{quotes.length}/5 currencies selected</span>
        <button type="button" className="text-button" onClick={exportConversions} disabled={!validAmount}>
          Export CSV
        </button>
      </div>
      <InlineNotice>
        Each quote is a separate published reference observation. Dates and values may differ across
        currencies; no bank payout or provider fee is included.
      </InlineNotice>
    </Card>
  )
}
