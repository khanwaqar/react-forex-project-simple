import { useEffect, useState } from 'react'

export function usePwa() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
    let activeRegistration: ServiceWorkerRegistration | null = null
    const register = async () => {
      try {
        activeRegistration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
        setRegistration(activeRegistration)
        if (activeRegistration.waiting && navigator.serviceWorker.controller) setUpdateAvailable(true)
        activeRegistration.addEventListener('updatefound', () => {
          const installing = activeRegistration?.installing
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller)
              setUpdateAvailable(true)
          })
        })
      } catch {
        // The app remains fully usable if a browser does not allow service workers.
      }
    }
    void register()
    return () => {
      activeRegistration?.update().catch(() => undefined)
    }
  }, [])

  function applyUpdate() {
    registration?.waiting?.postMessage({ type: 'SKIP_WAITING' })
    setUpdateAvailable(false)
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    })
  }

  return { updateAvailable, applyUpdate }
}
