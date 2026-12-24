import { useMutation } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { setServerTime } from './clock'
import { newTeller } from './steps'
import { useAway } from './use-away'
import { usePartnerSpot } from './use-partner-spot'
import type { Place } from './world/levels'
import { signalOf } from './features/moves/movement'
import { mover, walker } from './world/walker'

/** See AWAY_AFTER_MS in convex/presence.ts before you change it. */
const CHECK_IN_EVERY_MS = 40_000
/** A tab in the background draws no frames, and looks this often instead. */
const LOOK_EVERY_MS = 250
/** On a slow line, what you do meanwhile is told in one go. */
const MOST_UNDER_WAY = 2
const TRY_AGAIN_MS = 1_000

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
  const { partnerSpot, partnerNow } = usePartnerSpot(
    Boolean(householdId) && !isAway,
  )
  const latest = useRef({ place, carrying, isSeen: false })
  latest.current = { ...latest.current, place, carrying }

  useEffect(() => {
    if (!householdId) return
    const teller = newTeller()
    let hasTold = false
    /** The last move the partner was told about. */
    let toldMove = 0
    let underWay = 0
    let failedAt = -Infinity
    const look = (time: number, isAsked = false) => {
      // In the background you still answer a hug and lower your arms. A tab that
      // was never looked at has nothing to say.
      if (!hasTold && document.visibilityState === 'hidden') return
      if (!isAsked) {
        if (underWay >= MOST_UNDER_WAY) return
        if (time < failedAt + TRY_AGAIN_MS) return
      }
      const { place, carrying, isSeen } = latest.current
      const { x, z, turn, aim } = walker
      const gesture = signalOf(mover, toldMove)
      const step = teller.look(
        { place, carrying, x, z, turn, gesture },
        performance.timeOrigin + time,
        { isSeen, isAsked, aim },
      )
      if (!step) return
      hasTold = true
      toldMove = Math.max(toldMove, gesture?.count ?? 0)
      underWay++
      walk(step)
        // Moved out, or a bad moment.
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
    }, LOOK_EVERY_MS)
    tellNow = () => look(performance.now(), true)
    return () => {
      cancelAnimationFrame(frame)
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
    partnerSpot,
    /** The same, for every frame. */
    partnerNow,
    /** Says whether somebody else is there to see you walk. */
    setSeen: (isSeen: boolean) => {
      latest.current.isSeen = isSeen
    },
  }
}
