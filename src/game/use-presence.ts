import { useMutation } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { carried } from './carried'
import { closer, newTeller } from './steps'
import type { Audience, Step } from './steps'
import { useAway } from './use-away'
import { useHere } from './use-here'
import { usePartnerSpot } from './use-partner-spot'
import { useRelay } from './use-relay'
import type { Place } from './world/levels'
import { signalOf } from './features/moves/movement'
import { mover, walker } from './world/walker'

const LOOK_WHEN_HIDDEN_EVERY_MS = 250
const MOST_UNDER_WAY = 2
const TRY_AGAIN_MS = 1_000

let tellNow: (() => void) | null = null
export const tellWhere = () => tellNow?.()

export function usePresence(
  householdId: string | undefined,
  place: Place,
  carrying: string | null,
  isOnline: boolean,
  isPartnerOnline: boolean,
) {
  const walk = useMutation(api.presence.walk)
  const isAway = useAway()
  const isWatching = Boolean(householdId) && !isAway
  const hear = useRef<((step: Step) => void) | null>(null)
  const { relay, isRelayed } = useRelay(
    isWatching && isPartnerOnline ? householdId : undefined,
    hear,
  )
  const { partnerSpot, partnerNow, hearStep } = usePartnerSpot(
    isWatching,
    isRelayed,
  )
  hear.current = hearStep
  useHere(isAway ? undefined : householdId, isOnline)
  const latest = useRef({
    place,
    carrying,
    partner: 'close' as Audience,
    others: 'alone' as Audience,
  })
  latest.current = { ...latest.current, place, carrying }

  useEffect(() => {
    if (!householdId) return
    const teller = newTeller()
    let nearby = newTeller()
    let wasUp = false
    let hasTold = false
    let toldMove = 0
    let relayedMove = 0
    const tellRelay = (time: number) => {
      const isUp = relay.current?.isUp() ?? false
      if (isUp !== wasUp) nearby = newTeller()
      wasUp = isUp
      if (!isUp) return false
      const { place, carrying, partner } = latest.current
      const { x, z, turn, aim } = walker
      const gesture = signalOf(mover, relayedMove)
      const step = nearby.look(
        { place, carrying, x, z, turn, gesture },
        performance.timeOrigin + time,
        { audience: partner, aim },
      )
      if (step) {
        relay.current?.tell(step)
        carried.count('relay')
        relayedMove = Math.max(relayedMove, gesture?.count ?? 0)
      }
      return true
    }
    let underWay = 0
    let failedAt = -Infinity
    const look = (time: number, isAsked = false) => {
      if (!hasTold && document.visibilityState === 'hidden') return
      const isRelayed = tellRelay(time)
      if (!isAsked) {
        if (underWay >= MOST_UNDER_WAY) return
        if (time < failedAt + TRY_AGAIN_MS) return
      }
      const { place, carrying, partner, others } = latest.current
      const { x, z, turn, aim } = walker
      const gesture = signalOf(mover, toldMove)
      const left = partner === 'close' ? 'relayed' : 'alone'
      const audience = closer(isRelayed ? left : partner, others)
      const step = teller.look(
        { place, carrying, x, z, turn, gesture },
        performance.timeOrigin + time,
        { audience, isAsked, aim },
      )
      if (!step) return
      hasTold = true
      toldMove = Math.max(toldMove, gesture?.count ?? 0)
      underWay++
      carried.count('Convex')
      walk(step)
        .catch(() => {
          failedAt = performance.now()
          teller.forget()
        })
        .finally(() => underWay--)
    }
    let frame = requestAnimationFrame(function next(time) {
      look(time)
      frame = requestAnimationFrame(next)
    })
    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') look(performance.now())
    }, LOOK_WHEN_HIDDEN_EVERY_MS)
    tellNow = () => look(performance.now(), true)
    return () => {
      cancelAnimationFrame(frame)
      clearInterval(timer)
      tellNow = null
    }
  }, [householdId, walk, relay])

  return {
    partnerSpot,
    partnerNow,
    setAudience: (partner: Audience, others: Audience) => {
      Object.assign(latest.current, { partner, others })
    },
  }
}
