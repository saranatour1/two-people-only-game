import { useMutation, useQuery } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { setServerTime } from './clock'
import type { Place } from './world/levels'
import { signalOf } from './features/moves/movement'
import { mover, walker } from './world/walker'

const SEND_EVERY_MS = 200
const CHECK_IN_EVERY_MS = 25_000

/** Tells the partner where you are while you move, and reads where they are. */
export function usePresence(
  householdId: string | undefined,
  place: Place,
  carrying: string | null,
) {
  const walk = useMutation(api.presence.walk)
  const checkIn = useMutation(api.presence.checkIn)
  const partner = useQuery(api.presence.partner, householdId ? {} : 'skip')
  const latest = useRef({ place, carrying })
  latest.current = { place, carrying }

  useEffect(() => {
    if (!householdId) return
    let sent = ''
    let sending = false
    /** The last move the partner was told about. */
    let told = 0
    const timer = setInterval(async () => {
      // In the background you still answer a hug and lower your arms. A tab that
      // was never looked at has nothing to say.
      if (sending || (!sent && document.visibilityState === 'hidden')) return
      const round = (value: number) => Math.round(value * 100) / 100
      const spot = {
        ...latest.current,
        x: round(walker.x),
        z: round(walker.z),
        turn: round(walker.turn),
        gesture: signalOf(mover, told),
      }
      const next = JSON.stringify(spot)
      if (next === sent) return
      sending = true
      told = Math.max(told, spot.gesture?.count ?? 0)
      try {
        await walk({ spot })
        sent = next
      } catch {
        // Moved out, or offline. The next change tries again.
        sent = next
      } finally {
        sending = false
      }
    }, SEND_EVERY_MS)
    return () => clearInterval(timer)
  }, [householdId, walk])

  useEffect(() => {
    if (!householdId) return
    const hello = () => {
      const askedAt = Date.now()
      void checkIn()
        .then((time) => setServerTime(time, askedAt))
        .catch(() => undefined)
    }
    hello()
    const timer = setInterval(hello, CHECK_IN_EVERY_MS)
    return () => clearInterval(timer)
  }, [householdId, checkIn])

  return partner ?? null
}
