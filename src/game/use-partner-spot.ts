import { useConvex } from 'convex/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import { newFollowers } from './followers'
import type { Spot, Step } from './steps'

const TELL_PAGE_EVERY_MS = 200
const SERVER_CATCHES_UP_MS = 10_000

export function usePartnerSpot(isWatching: boolean, isRelayed: boolean) {
  const convex = useConvex()
  const [followers] = useState(newFollowers)
  const relayed = useRef({ at: 0, heardAt: -Infinity })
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
