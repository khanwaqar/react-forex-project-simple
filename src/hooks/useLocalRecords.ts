import { useCallback, useEffect, useState } from 'react'
import {
  deleteLocalRecord,
  listLocalRecords,
  putLocalRecord,
  type LocalRecord,
  type LocalStore,
} from '../services/storage/localDb'
import { announceAction } from '../utils/feedback'

export function useLocalRecords<T extends LocalRecord>(store: LocalStore) {
  const [records, setRecords] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setRecords(await listLocalRecords<T>(store))
      setError(null)
    } catch {
      setError('Local browser storage is unavailable. Try a current browser or private-storage setting.')
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    let active = true
    listLocalRecords<T>(store)
      .then((loaded) => {
        if (!active) return
        setRecords(loaded)
        setError(null)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setError('Local browser storage is unavailable. Try a current browser or private-storage setting.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [store])

  const save = useCallback(
    async (record: T) => {
      try {
        await putLocalRecord(store, record)
        await reload()
        const label = 'title' in record ? record.title : 'record'
        announceAction(`${label} saved in this browser only.`)
      } catch (error) {
        announceAction(
          'Could not save this item to browser storage. Try again or check browser storage settings.',
        )
        throw error
      }
    },
    [reload, store],
  )

  const remove = useCallback(
    async (id: string) => {
      try {
        await deleteLocalRecord(store, id)
        await reload()
        announceAction('Saved item removed from this browser.')
      } catch (error) {
        announceAction('Could not remove this item from browser storage. Try again.')
        throw error
      }
    },
    [reload, store],
  )

  return { records, loading, error, reload, save, remove }
}
