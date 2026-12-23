import { useMutation, useQuery } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { setServerTime } from './clock'
import { LOOK_EVERY_MS, isWorthTelling } from './sending'
import { useAway } from './use-away'
import type { Place } from './world/levels'
import { signalOf } from './features/moves/movement'
import { mover, walker } from './world/walker'

const CHECK_IN_EVERY_MS = 25_000

let tellNow: (() => void) | null = null
/**
 * Tells the server where you are, if it does not know yet. Goes before every
 * other mutation, see app.tsx, because many of them ask whether you are close.
 */
export const tellWhere = () => tellNow?.()

/** Tells the partner where you are while you move, and reads where they are. */
export function usePresence(
  householdId: string | undefined,
  place: Place,
  carrying: string | null,
) {
  const walk = useMutation(api.presence.walk)
  const checkIn = useMutation(api.presence.checkIn)
  // A tab that nobody looks at counts as gone, and does not follow anyone.
  const isAway = useAway()
  const partner = useQuery(
    api.presence.partner,
    householdId && !isAway ? {} : 'skip',
  )
  const latest = useRef({ place, carrying, isSeen: false })
  latest.current = { ...latest.current, place, carrying }

  useEffect(() => {
    if (!householdId) return
    let sent: ReturnType<typeof spotNow> | null = null
    let before: ReturnType<typeof spotNow> | null = null
    let sentAt = 0
    let sending = 0
    /** The last move the partner was told about. */
    let told = 0
    const round = (value: number) => Math.round(value * 100) / 100
    const spotNow = () => ({
      place: latest.current.place,
      carrying: latest.current.carrying,
      x: round(walker.x),
      z: round(walker.z),
      turn: round(walker.turn),
      gesture: signalOf(mover, told),
    })
    const send = (spot: ReturnType<typeof spotNow>) => {
      sent = spot
      sentAt = Date.now()
      sending++
      told = Math.max(told, spot.gesture?.count ?? 0)
      void walk({ spot })
        // Moved out, or offline. The next change tries again.
        .catch(() => undefined)
        .finally(() => sending--)
    }
    const look = (isSeen: boolean) => {
      // In the background you still answer a hug and lower your arms. A tab that
      // was never looked at has nothing to say.
      if (!sent && document.visibilityState === 'hidden') return
      const spot = spotNow()
      const sinceMs = Date.now() - sentAt
      if (isWorthTelling({ spot, told: sent, before, isSeen, sinceMs }))
        send(spot)
      before = spot
    }
    const timer = setInterval(() => {
      if (!sending) look(latest.current.isSeen)
    }, LOOK_EVERY_MS)
    tellNow = () => look(true)
    return () => {
      clearInterval(timer)
      tellNow = null
    }
  }, [householdId, walk])

  useEffect(() => {
    if (!householdId || isAway) return
    const hello = () => {
      const askedAt = Date.now()
      void checkIn()
        .then((time) => setServerTime(time, askedAt))
        .catch(() => undefined)
    }
    hello()
    const timer = setInterval(hello, CHECK_IN_EVERY_MS)
    return () => clearInterval(timer)
  }, [householdId, checkIn, isAway])

  return {
    partnerSpot: partner ?? null,
    /** Says whether somebody else is there to see you walk. */
    setSeen: (isSeen: boolean) => {
      latest.current.isSeen = isSeen
    },
  }
}
