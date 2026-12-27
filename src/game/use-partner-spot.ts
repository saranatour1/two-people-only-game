import { useConvex } from 'convex/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { isAlike } from './alike'
import { newDelays } from './delivery'
import { newFollowers } from './followers'
import type { Spot, Step } from './steps'

const TELL_PAGE_EVERY_MS = 200
const SERVER_CATCHES_UP_MS = 10_000

export function usePartnerSpot(
  isWatching: boolean,
  onServerStep: (delayMs: number) => void,
) {
  const convex = useConvex()
  const [followers] = useState(newFollowers)
  const relayed = useRef({ at: 0, heardAt: -Infinity })
  const [delayOf] = useState(newDelays)
  const lastServerStepAt = useRef(0)
  useEffect(() => {
    if (!isWatching) return
    const watch = convex.watchQuery(api.steps.partnerStep, {})
    const hear = () => {
      const said = watch.localQueryResult()
      if (said === undefined) return
      const stepAt = said?.going?.at
      if (stepAt && stepAt !== lastServerStepAt.current) {
        lastServerStepAt.current = stepAt
        const now = performance.timeOrigin + performance.now()
        onServerStep(delayOf(now - stepAt, now))
      }
      const { at, heardAt } = relayed.current
      const isOld = (stepAt ?? Infinity) < at
      if (isOld && performance.now() < heardAt + SERVER_CATCHES_UP_MS) return
      followers.hear(said ? [['partner', said]] : [])
    }
    const stop = watch.onUpdate(hear)
    hear()
    return () => {
      stop()
    }
  }, [convex, followers, isWatching, delayOf, onServerStep])
  useEffect(() => {
    if (!isWatching) return
    return () => {
      relayed.current = { at: 0, heardAt: -Infinity }
      followers.hear([])
    }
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
  const told = useRef<Spot | null>(null)
  useEffect(() => {
    const look = () => {
      const now = partnerNow()
      if (isAlike(told.current, now)) return
      told.current = now
      setPartnerSpot(now)
    }
    look()
    const timer = setInterval(look, TELL_PAGE_EVERY_MS)
    return () => clearInterval(timer)
  }, [partnerNow])

  return { partnerSpot, partnerNow, hearStep }
}
