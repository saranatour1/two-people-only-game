import { useConvexAuth, useQuery } from 'convex/react'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../convex/_generated/api'
import { CurrentContext, currentOf } from './use-current'

export function CurrentProvider({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const live = useQuery(api.game.current, isAuthenticated ? {} : 'skip')
  const isComing = isLoading || isAuthenticated
  const known = useMemo(() => currentOf(live, isComing), [live, isComing])
  return <CurrentContext value={known}>{children}</CurrentContext>
}
