import { useConvexAuth } from 'convex/react'
import { useNeededQuery } from './use-query'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { api } from '~/lib/api'
import { CurrentContext, currentOf } from './use-current'

export function CurrentProvider({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const live = useNeededQuery(api.game.current, isAuthenticated ? {} : 'skip')
  const isComing = isLoading || isAuthenticated
  const known = useMemo(() => currentOf(live, isComing), [live, isComing])
  return <CurrentContext value={known}>{children}</CurrentContext>
}
