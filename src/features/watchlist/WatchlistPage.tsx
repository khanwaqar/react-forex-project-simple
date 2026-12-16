import { useState } from 'react'
import { ArrowDown, ArrowUp, Heart, Plus, Trash2 } from 'lucide-react'
import CurrencySelector from '../../components/currency/CurrencySelector'
import RateSource from '../../components/currency/RateSource'
import { Card, CardHeading, EmptyState, ErrorState, PageHeading } from '../../components/ui/Primitives'
import { useCurrencies, useLatestRates } from '../../hooks/useRates'
import { useWatchlistStore } from '../../stores/watchlistStore'
import { formatCurrency, formatDate } from '../../utils/money/format'
import type { CurrencyPair } from '../../types/currency'

function WatchRate({ pair }: { pair: CurrencyPair }) {
  const query = useLatestRates(pair.base)
  const rate = query.data?.rates[pair.quote]
  return (
    <article className="watchlist-card-row">
      <div className="watchlist-pair-heading">
        <span className="pair-flag-stack">
          <span>{pair.base}</span>
          <span>{pair.quote}</span>
        </span>
        <div>
          <h3>
            {pair.base}/{pair.quote}
          </h3>
          <p>
            {query.data
              ? `${query.data.source} · ${formatDate(query.data.rateDates[pair.quote] || query.data.date)}`
              : 'Daily reference observation'}
          </p>
        </div>
      </div>
      <div className="watchlist-value">
        {rate ? formatCurrency(rate, pair.quote, 'en', true) : query.isLoading ? 'Loading…' : 'Unavailable'}
      </div>
      {query.isError && !query.data && <p className="inline-error">{query.error.message}</p>}
    </article>
  )
}

export default function WatchlistPage() {
  const pairs = useWatchlistStore((state) => state.pairs)
  const reorder = useWatchlistStore((state) => state.reorder)
  const removePair = useWatchlistStore((state) => state.removePair)
  const currencies = useCurrencies()
  const [base, setBase] = useState('USD')
  const [quote, setQuote] = useState('PKR')
  const candidate = { base, quote }
  const alreadySaved = pairs.some((pair) => pair.base === base && pair.quote === quote)

  function move(index: number, offset: -1 | 1) {
    const nextIndex = index + offset
    if (nextIndex < 0 || nextIndex >= pairs.length) return
    const next = [...pairs]
    const currentPair = next[index]
    const displacedPair = next[nextIndex]
    if (!currentPair || !displacedPair) return
    next[index] = displacedPair
    next[nextIndex] = currentPair
    reorder(next)
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="YOUR LOCAL WATCHLIST"
        title="Saved currency pairs"
        description="Favorites are stored only in this browser. Each pair shows its own published observation date."
      />
      <Card className="watchlist-add-card">
        <CardHeading
          title="Add a pair"
          description="Only currency pairs returned by the selected provider can be saved."
        />
        <div className="watchlist-add-controls">
          <CurrencySelector
            label="Base currency"
            value={base}
            onChange={setBase}
            currencies={currencies.data?.filter((item) => item.type === 'currency') ?? []}
          />
          <CurrencySelector
            label="Quote currency"
            value={quote}
            onChange={setQuote}
            currencies={currencies.data?.filter((item) => item.type === 'currency') ?? []}
          />
          <button
            type="button"
            className="button button-primary"
            onClick={() => useWatchlistStore.getState().togglePair(candidate)}
            disabled={alreadySaved}
          >
            <Plus size={16} />
            {alreadySaved ? 'Already saved' : 'Add pair'}
          </button>
        </div>
        {currencies.isError && !currencies.data && (
          <ErrorState message={currencies.error.message} onRetry={() => void currencies.refetch()} />
        )}
      </Card>
      <Card className="watchlist-list-card">
        <CardHeading
          title={`${pairs.length} saved pair${pairs.length === 1 ? '' : 's'}`}
          description="Use the arrow controls to change display order."
          action={<Heart size={17} className="heart-mark" />}
        />
        {pairs.length ? (
          <div className="watchlist-cards">
            {pairs.map((pair, index) => (
              <div className="watchlist-row-wrapper" key={`${pair.base}/${pair.quote}`}>
                <WatchRate pair={pair} />
                <div className="watchlist-row-actions">
                  <button
                    type="button"
                    className="icon-action"
                    aria-label={`Move ${pair.base}/${pair.quote} up`}
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-action"
                    aria-label={`Move ${pair.base}/${pair.quote} down`}
                    onClick={() => move(index, 1)}
                    disabled={index === pairs.length - 1}
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-action danger-action"
                    aria-label={`Remove ${pair.base}/${pair.quote}`}
                    onClick={() => removePair(pair)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Your watchlist is empty"
            description="Add a currency pair above or save one from the exchange rates table."
          />
        )}
        {pairs.length > 0 && (
          <div className="watchlist-footnote">
            <RateSource observation={undefined} />
            <span>Saved pair choices are local browser data; they are not synchronized to an account.</span>
          </div>
        )}
      </Card>
    </div>
  )
}
