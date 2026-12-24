import { useConvex } from 'convex/react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../convex/_generated/api'
import { newFollowers } from './followers'
import type { Spot } from './steps'

/** How often the page around the partner hears where they are. */
const TELL_PAGE_MS = 200

/** Where the partner is, as they walk. */
export function usePartnerSpot(isWatching: boolean) {
  const convex = useConvex()
  const [followers] = useState(newFollowers)
  // Not with `useQuery`: then the whole page would render first, and that takes
  // longer than the news did to get here.
  useEffect(() => {
    if (!isWatching) return
    const watch = convex.watchQuery(api.presence.partnerStep, {})
    const hear = () => {
      const said = watch.localQueryResult()
      followers.hear(said ? [['partner', said]] : [])
    }
    const stop = watch.onUpdate(hear)
    hear()
    return () => {
      stop()
      followers.hear([])
    }
  }, [convex, followers, isWatching])
  /** For every frame. Does not make anything render. */
  const partnerNow = useCallback(() => followers.now('partner'), [followers])

  const [partnerSpot, setPartnerSpot] = useState<Spot | null>(null)
  useEffect(() => {
    const look = () => {
      const now = partnerNow()
      setPartnerSpot((before) =>
        JSON.stringify(before) === JSON.stringify(now) ? before : now,
      )
    }
    look()
    const timer = setInterval(look, TELL_PAGE_MS)
    return () => clearInterval(timer)
  }, [partnerNow])

  return { partnerSpot, partnerNow }
}
