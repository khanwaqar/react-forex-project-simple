import { useCallback, useEffect, useState } from 'react'
import {
  deleteLocalRecord,
  listLocalRecords,
  putLocalRecord,
  type LocalRecord,
  type LocalStore,
} from '../services/storage/localDb'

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
      await putLocalRecord(store, record)
      await reload()
    },
    [reload, store],
  )

  const remove = useCallback(
    async (id: string) => {
      await deleteLocalRecord(store, id)
      await reload()
    },
    [reload, store],
  )

  return { records, loading, error, reload, save, remove }
}
