import { useMemo, useState } from 'react'
import { Clock3, ExternalLink, Search, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeading, EmptyState } from '../../components/ui/Primitives'
import { useLocalRecords } from '../../hooks/useLocalRecords'
import type {
  FreelanceScenario,
  Holding,
  RemittanceQuoteRecord,
  SavedCalculation,
  TravelTrip,
} from '../../types/finance'
import { formatDate } from '../../utils/money/format'
import { downloadCsv } from '../../utils/csv'

type HistoryCategory = 'conversion' | 'freelance' | 'business' | 'remittance' | 'travel' | 'holding'
type FilterCategory = 'all' | HistoryCategory
interface HistoryEntry {
  id: string
  category: HistoryCategory
  date: string
  title: string
  detail: string
  destination: string
  remove: () => void
}

const CATEGORY_LABELS: Record<HistoryCategory, string> = {
  conversion: 'Conversion',
  freelance: 'Freelance',
  business: 'Business',
  remittance: 'Remittance',
  travel: 'Travel',
  holding: 'Holding',
}

export default function ConversionHistory() {
  const {
    records: calculationRecords,
    remove: removeCalculation,
    loading: calculationsLoading,
  } = useLocalRecords<SavedCalculation>('calculations')
  const {
    records: quoteRecords,
    remove: removeQuote,
    loading: quotesLoading,
  } = useLocalRecords<RemittanceQuoteRecord>('remittanceQuotes')
  const {
    records: tripRecords,
    remove: removeTrip,
    loading: tripsLoading,
  } = useLocalRecords<TravelTrip>('trips')
  const {
    records: holdingRecords,
    remove: removeHolding,
    loading: holdingsLoading,
  } = useLocalRecords<Holding>('holdings')
  const {
    records: freelanceRecords,
    remove: removeFreelance,
    loading: freelanceLoading,
  } = useLocalRecords<FreelanceScenario>('freelanceScenarios')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<FilterCategory>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const allRecords = useMemo<HistoryEntry[]>(
    () =>
      [
        ...calculationRecords.map((record) => ({
          id: record.id,
          category:
            record.category === 'conversion'
              ? ('conversion' as const)
              : record.category === 'freelance'
                ? ('freelance' as const)
                : ('business' as const),
          date: record.createdAt.slice(0, 10),
          title: record.title,
          detail:
            record.category === 'conversion'
              ? `${record.values.amount || ''} ${record.values.base || ''} → ${record.values.quote || ''} ${record.values.result || ''} · ${record.values.source || ''} ${record.values.observationDate || ''}`
              : `${record.values.payCurrency || record.values.currency || ''} · ${record.values.receiveCurrency || record.values.localCurrency || ''} · saved inputs and outputs`,
          destination:
            record.category === 'conversion'
              ? `/?from=${record.values.base || ''}&to=${record.values.quote || ''}&amount=${record.values.amount || ''}`
              : record.category === 'freelance'
                ? `/freelance?scenario=${record.id}`
                : `/business?scenario=${record.id}`,
          remove: () => void removeCalculation(record.id),
        })),
        ...freelanceRecords.map((record) => ({
          id: record.id,
          category: 'freelance' as const,
          date: record.createdAt.slice(0, 10),
          title: record.name,
          detail: `${record.values.amount || ''} ${record.values.payCurrency || ''} · ${record.values.receiveCurrency || ''} · saved assumptions`,
          destination: `/freelance?scenario=${record.id}`,
          remove: () => void removeFreelance(record.id),
        })),
        ...quoteRecords.map((record) => ({
          id: record.id,
          category: 'remittance' as const,
          date: record.createdAt.slice(0, 10),
          title: record.providerLabel,
          detail: `${record.sendingAmount} ${record.sendingCurrency} → ${record.receivingCurrency} · manual quote ${record.quotedRate}`,
          destination: `/remittance?quote=${record.id}`,
          remove: () => void removeQuote(record.id),
        })),
        ...tripRecords.map((record) => ({
          id: record.id,
          category: 'travel' as const,
          date: record.updatedAt.slice(0, 10),
          title: record.name,
          detail: `${record.destination} · ${record.budget} ${record.homeCurrency} · ${record.expenses.length} expense(s)`,
          destination: `/travel?tripId=${record.id}`,
          remove: () => void removeTrip(record.id),
        })),
        ...holdingRecords.map((record) => ({
          id: record.id,
          category: 'holding' as const,
          date: record.updatedAt.slice(0, 10),
          title: `${record.amount} ${record.currency} holding`,
          detail: `Acquired ${record.acquisitionDate} · ${record.acquisitionRate} ${record.homeCurrency} per unit`,
          destination: `/holdings?holdingId=${record.id}`,
          remove: () => void removeHolding(record.id),
        })),
      ].sort((left, right) => right.date.localeCompare(left.date)),
    [
      calculationRecords,
      freelanceRecords,
      holdingRecords,
      quoteRecords,
      tripRecords,
      removeCalculation,
      removeFreelance,
      removeHolding,
      removeQuote,
      removeTrip,
    ],
  )

  const filtered = allRecords.filter((record) => {
    const matchesCategory = category === 'all' || record.category === category
    const matchesSearch = `${record.title} ${record.detail} ${CATEGORY_LABELS[record.category]}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
    const matchesDate = (!from || record.date >= from) && (!to || record.date <= to)
    return matchesCategory && matchesSearch && matchesDate
  })

  function exportHistory() {
    downloadCsv(
      'forexpulse-local-financial-history.csv',
      ['Date', 'Category', 'Title', 'Details', 'Reopen path'],
      filtered.map((record) => [
        record.date,
        CATEGORY_LABELS[record.category],
        record.title,
        record.detail,
        record.destination,
      ]),
    )
  }

  const loading = calculationsLoading || quotesLoading || tripsLoading || holdingsLoading || freelanceLoading

  return (
    <Card className="conversion-history-card">
      <CardHeading
        title="Saved calculations & local records"
        description="Search, filter, reopen or remove records stored on this device."
        action={
          <button className="text-button" type="button" onClick={exportHistory} disabled={!filtered.length}>
            Export CSV
          </button>
        }
      />
      <div className="history-record-filters">
        <label className="table-search">
          <span className="sr-only">Search financial history</span>
          <span className="table-search-box">
            <Search size={15} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search saved local records"
            />
          </span>
        </label>
        <label className="form-field">
          <span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value as FilterCategory)}>
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span>From date</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="form-field">
          <span>To date</span>
          <input type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>
      {loading && <p className="muted-copy">Loading local records…</p>}
      {filtered.length ? (
        <div className="conversion-history-list">
          {filtered.map((record) => (
            <article className="conversion-history-row" key={`${record.category}-${record.id}`}>
              <span className="conversion-history-icon">
                <Clock3 size={16} />
              </span>
              <div className="conversion-history-main">
                <strong>{record.title}</strong>
                <small>
                  {CATEGORY_LABELS[record.category]} · {formatDate(record.date)} · {record.detail}
                </small>
              </div>
              <Link className="button button-outline button-small" to={record.destination}>
                Reopen <ExternalLink size={13} />
              </Link>
              <button
                className="icon-action danger-action"
                type="button"
                aria-label={`Delete ${record.title}`}
                onClick={record.remove}
              >
                <Trash2 size={14} />
              </button>
            </article>
          ))}
        </div>
      ) : (
        !loading && (
          <EmptyState
            title={allRecords.length ? 'No records match these filters' : 'No local financial history yet'}
            description={
              allRecords.length
                ? 'Adjust search, date or category filters.'
                : 'Save conversions, quotes, trips, holdings or calculator scenarios to find them here.'
            }
          />
        )
      )}
    </Card>
  )
}
