import { AlertTriangle, Clock3, Globe2 } from 'lucide-react'
import type { RateMap, RateObservation } from '../../types/currency'
import { formatDate } from '../../utils/money/format'
import { isStaleObservation } from '../../services/providers/frankfurter'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'

type SourceObservation = RateMap | RateObservation

export default function RateSource({
  observation,
  compact = false,
  manual = false,
  cached = false,
}: {
  observation?: SourceObservation
  compact?: boolean
  manual?: boolean
  cached?: boolean
}) {
  const online = useOnlineStatus()
  if (manual)
    return (
      <span className="source-chip source-manual">
        <span className="source-dot" />
        Manually entered rate
      </span>
    )
  if (observation?.type === 'identity')
    return (
      <span
        className="source-chip source-manual"
        title="No currency exchange is required when both codes match."
      >
        <span className="source-dot" />
        Exact same-currency identity rate (1:1)
      </span>
    )
  if (!observation)
    return (
      <span className="source-chip">
        <Globe2 size={13} />
        Reference rate unavailable
      </span>
    )
  const oldObservation = isStaleObservation(observation.date)
  const usingCache = cached || !online
  const stale = oldObservation || usingCache
  const retrievedAt = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(observation.fetchedAt),
  )
  return (
    <span
      className={`source-chip ${stale ? 'source-stale' : ''}`}
      title={`${observation.source}; observation date ${observation.date}; last retrieved ${observation.fetchedAt}`}
    >
      {stale ? <AlertTriangle size={13} /> : <Clock3 size={13} />}
      <span>
        {compact
          ? observation.source
          : `${observation.source} · ${formatDate(observation.date)} · checked ${retrievedAt}`}
      </span>
      {usingCache && <span className="cached-label">Cached</span>}
      {oldObservation && <span className="sr-only">This observation is older than seven days.</span>}
    </span>
  )
}
