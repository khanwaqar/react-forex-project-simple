import { useEffect, useMemo, type ReactNode } from 'react'
import { QueryClient, defaultShouldDehydrateQuery } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { useSettingsStore } from '../stores/settingsStore'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
})

function ThemeSync() {
  const preference = useSettingsStore((state) => state.theme)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const theme = preference === 'system' ? (media.matches ? 'light' : 'dark') : preference
      document.documentElement.dataset.theme = theme
      document.documentElement.style.colorScheme = theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [preference])
  return null
}

export default function AppProviders({ children }: { children: ReactNode }) {
  const persister = useMemo(
    () =>
      createSyncStoragePersister({
        storage: window.localStorage,
        key: 'forexpulse-query-cache-v1',
        throttleTime: 1_000,
      }),
    [],
  )
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        buster: 'forexpulse-v1',
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            defaultShouldDehydrateQuery(query) && query.meta?.persist !== false,
        },
      }}
    >
      <ThemeSync />
      {children}
    </PersistQueryClientProvider>
  )
}
