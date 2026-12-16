import type { ReactNode } from 'react'
import { NetworkStatusContext } from './networkStatus'

export default function NetworkStatusProvider({
  online,
  children,
}: {
  online: boolean
  children: ReactNode
}) {
  return <NetworkStatusContext.Provider value={online}>{children}</NetworkStatusContext.Provider>
}
