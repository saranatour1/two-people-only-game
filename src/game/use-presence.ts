import { useConvex, useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { carried } from './carried'
import { newDelivery } from './delivery'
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
let tellAfresh: (() => void) | null = null
const tellWhereAfresh = () => tellAfresh?.()

export function usePresence(
  householdId: string | undefined,
  place: Place,
  carrying: string | null,
  onlineUntil: number | null,
  isPartnerOnline: boolean,
) {
  const convex = useConvex()
  const walk = useMutation(api.steps.walk)
  const [delivery] = useState(newDelivery)
  const isAway = useAway()
  const isWatching = Boolean(householdId) && !isAway
  const hear = useRef<((step: Step) => void) | null>(null)
  const relay = useRelay(
    isWatching && isPartnerOnline ? householdId : undefined,
    hear,
  )
  const { partnerSpot, partnerNow, hearStep } = usePartnerSpot(
    isWatching,
    delivery.cameLater,
  )
  hear.current = hearStep
  useHere(isAway ? undefined : householdId, onlineUntil, tellWhereAfresh)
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
    let wasRelayed = false
    let hasTold = false
    let toldMove = 0
    let relayedMove = 0
    const underWay = new Set<{ sentAt: number }>()
    let disconnectedAt: number | null = null
    const watchConnection = () => {
      const { hasEverConnected, isWebSocketConnected } =
        convex.connectionState()
      disconnectedAt =
        hasEverConnected && !isWebSocketConnected
          ? (disconnectedAt ?? performance.now())
          : null
    }
    watchConnection()
    const stopWatching = convex.subscribeToConnectionState(watchConnection)
    const lookAtDelivery = (time: number) => {
      const waitingSince = Math.min(
        disconnectedAt ?? time,
        ...[...underWay].map(({ sentAt }) => sentAt),
      )
      delivery.hasWaited(time - waitingSince)
      relay.current?.setNeeds(delivery.isLate())
    }
    const tellRelay = (time: number) => {
      lookAtDelivery(time)
      const isReady = relay.current?.isUp() ?? false
      const isRelayed = isReady && (relay.current?.isNeeded() ?? false)
      if (isRelayed !== wasRelayed) nearby = newTeller()
      wasRelayed = isRelayed
      Object.assign(carried, { isRelayed, isRelayReady: isReady })
      if (!isRelayed) return false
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
    let failedAt = -Infinity
    const look = (time: number, isAsked = false) => {
      if (!hasTold && document.visibilityState === 'hidden') return
      const isRelayed = tellRelay(time)
      if (!isAsked) {
        if (underWay.size >= MOST_UNDER_WAY) return
        if (time < failedAt + TRY_AGAIN_MS) return
      }
      const { place, carrying, partner, others } = latest.current
      const { x, z, turn, aim } = walker
      const gesture = signalOf(mover, toldMove)
      const audience = closer(
        isRelayed && partner === 'close' ? 'relayed' : partner,
        others,
      )
      const step = teller.look(
        { place, carrying, x, z, turn, gesture },
        performance.timeOrigin + time,
        { audience, isAsked, aim },
      )
      if (!step) return
      hasTold = true
      toldMove = Math.max(toldMove, gesture?.count ?? 0)
      const sent = { sentAt: performance.now() }
      underWay.add(sent)
      carried.count('Convex')
      walk(step)
        .then(() => {
          carried.answeredAfterMs = performance.now() - sent.sentAt
          delivery.took(carried.answeredAfterMs)
        })
        .catch((error: unknown) => {
          if (!(error instanceof ConvexError)) delivery.fail()
          failedAt = performance.now()
          teller.forget()
        })
        .finally(() => underWay.delete(sent))
    }
    let frame = requestAnimationFrame(function next(time) {
      look(time)
      frame = requestAnimationFrame(next)
    })
    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') look(performance.now())
    }, LOOK_WHEN_HIDDEN_EVERY_MS)
    tellNow = () => look(performance.now(), true)
    tellAfresh = () => {
      teller.forget()
      tellNow?.()
    }
    return () => {
      cancelAnimationFrame(frame)
      clearInterval(timer)
      stopWatching()
      tellNow = tellAfresh = null
    }
  }, [householdId, convex, delivery, walk, relay])

  return {
    partnerSpot,
    partnerNow,
    setAudience: (partner: Audience, others: Audience) => {
      Object.assign(latest.current, { partner, others })
    },
  }
}
