import { useConvex } from 'convex/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import { newFollowers } from './followers'
import type { Spot, Step } from './steps'

/** How often the page around the partner hears where they are. */
const TELL_PAGE_EVERY_MS = 200
/** For so long after the relay broke, the server may know less than it said. */
const SERVER_CATCHES_UP_MS = 10_000

/** Where the partner is, as they walk. */
export function usePartnerSpot(
  isWatching: boolean,
  /** The relay brings their steps, so nobody has to ask the server. */
  isRelayed: boolean,
) {
  const convex = useConvex()
  const [followers] = useState(newFollowers)
  /** The last step over the relay, by their clock and by this one. */
  const relayed = useRef({ at: 0, heardAt: -Infinity })
  // Not with `useQuery`: then the whole page would render first, and that takes
  // longer than the news did to get here.
  useEffect(() => {
    if (!isWatching || isRelayed) return
    const watch = convex.watchQuery(api.presence.partnerStep, {})
    const hear = () => {
      const said = watch.localQueryResult()
      if (said === undefined) return
      const { at, heardAt } = relayed.current
      const isOld = (said?.going?.at ?? Infinity) < at
      if (isOld && performance.now() < heardAt + SERVER_CATCHES_UP_MS) return
      followers.hear(said ? [['partner', said]] : [])
    }
    const stop = watch.onUpdate(hear)
    hear()
    return () => {
      stop()
    }
  }, [convex, followers, isWatching, isRelayed])
  useEffect(() => {
    if (isWatching) return () => followers.hear([])
  }, [followers, isWatching])
  const hearStep = useCallback(
    (step: Step) => {
      relayed.current = { at: step.going.at, heardAt: performance.now() }
      followers.hear([['partner', step]])
    },
    [followers],
  )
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
    const timer = setInterval(look, TELL_PAGE_EVERY_MS)
    return () => clearInterval(timer)
  }, [partnerNow])

  return { partnerSpot, partnerNow, hearStep }
}
