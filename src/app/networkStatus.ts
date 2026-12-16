import { createContext, useContext } from 'react'

export const NetworkStatusContext = createContext<boolean | null>(null)

export function useNetworkStatus() {
  const value = useContext(NetworkStatusContext)
  return value ?? navigator.onLine
}
