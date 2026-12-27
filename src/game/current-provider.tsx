import { useConvexAuth } from 'convex/react'
import { useNeededQuery } from './use-query'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { joinPieces } from './pieces'
import { CurrentContext, PIECES, currentOf } from './use-current'

export function CurrentProvider({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const args = isAuthenticated ? {} : 'skip'
  const home = useNeededQuery(PIECES.home, args)
  const pantry = useNeededQuery(PIECES.pantry, args)
  const pet = useNeededQuery(PIECES.pet, args)
  const moods = useNeededQuery(PIECES.moods, args)
  const town = useNeededQuery(PIECES.town, args)
  const hobbies = useNeededQuery(PIECES.hobbies, args)
  const live = useMemo(
    () => joinPieces({ home, pantry, pet, moods, town, hobbies }),
    [home, pantry, pet, moods, town, hobbies],
  )
  const isComing = isLoading || isAuthenticated
  const known = useMemo(() => currentOf(live, isComing), [live, isComing])
  return <CurrentContext value={known}>{children}</CurrentContext>
}
