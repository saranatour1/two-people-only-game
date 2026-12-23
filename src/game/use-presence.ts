import { Sender } from '@convex-dev/batched-replay'
import { useMutation } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { setServerTime } from './clock'
import type { Spot } from './partner-steps'
import { LOOK_EVERY_MS, SEND_EVERY_MS, isWorthTelling } from './sending'
import { useAway } from './use-away'
import { usePartnerSpot } from './use-partner-spot'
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
  const walked = useMutation(api.presence.walked)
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
    let told: Spot | null = null
    let before: Spot | null = null
    let toldAt = 0
    /** The last move the partner was told about. */
    let toldMove = 0
    /** What is on its way to the server, or there. */
    let known: Spot | null = null
    const sender = new Sender<Spot>({
      flushMs: SEND_EVERY_MS,
      send: (batch) => {
        known = batch.samples.at(-1)?.v ?? null
        return walked(batch)
      },
      // Moved out, or a bad moment. The sender tries again by itself.
      onError: () => {
        known = null
      },
    })
    const round = (value: number) => Math.round(value * 100) / 100
    const look = (isSeen: boolean) => {
      // In the background you still answer a hug and lower your arms. A tab that
      // was never looked at has nothing to say.
      if (!told && document.visibilityState === 'hidden') return
      const spot = {
        place: latest.current.place,
        carrying: latest.current.carrying,
        x: round(walker.x),
        z: round(walker.z),
        turn: round(walker.turn),
        gesture: signalOf(mover, toldMove),
      }
      const sinceMs = Date.now() - toldAt
      if (isWorthTelling({ spot, told, before, isSeen, sinceMs })) {
        told = spot
        toldAt = Date.now()
        toldMove = Math.max(toldMove, spot.gesture?.count ?? 0)
        sender.push(spot)
        // Nobody watches these steps one by one, so there is nothing to collect.
        if (!latest.current.isSeen) void sender.flush()
      }
      before = spot
    }
    const timer = setInterval(() => look(latest.current.isSeen), LOOK_EVERY_MS)
    tellNow = () => {
      look(true)
      if (told === known) return
      void sender.flush()
      // Another batch is still under way, and these steps wait for it.
      if (told && told !== known) {
        known = told
        void walk({ spot: told }).catch(() => undefined)
      }
    }
    return () => {
      clearInterval(timer)
      sender.dispose()
      tellNow = null
    }
  }, [householdId, walk, walked])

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
