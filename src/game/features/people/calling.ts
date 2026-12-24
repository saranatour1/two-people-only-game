import { useEffect, useRef } from 'react'
import { FOLK } from '../../../../convex/lib/people'
import { walker } from '../../world/walker'
import { bodyOf } from './folk'

/** How close you pass by before somebody speaks up. */
const SPEAKS_UP_WITHIN_M = 7
/** Marktstraße is not a chorus. */
const QUIET_BETWEEN_CALLS_MS = 45_000
/** Nobody asks the same person all the time. */
const SAME_PERSON_AGAIN_MS = 5 * 60_000

const awayFrom = (id: string) => {
  const { x, z } = bodyOf(id)
  return Math.hypot(x - walker.x, z - walker.z)
}

/** Lets people in the street ask for a favour when you walk past. */
export function useCalling({
  isListening,
  now,
  wants,
  onCall,
}: {
  isListening: boolean
  now: number
  /** Whether they need something. */
  wants: (id: string) => boolean
  onCall: (id: string) => void
}) {
  const called = useRef<{ at: number; by: Record<string, number> }>({
    at: 0,
    by: {},
  })
  const latest = useRef({ wants, onCall })
  latest.current = { wants, onCall }
  useEffect(() => {
    const { at, by } = called.current
    if (!isListening || now - at < QUIET_BETWEEN_CALLS_MS) return
    const { wants, onCall } = latest.current
    const [closest] = Object.keys(FOLK)
      .filter((id) => now - (by[id] ?? 0) >= SAME_PERSON_AGAIN_MS && wants(id))
      .map((id) => ({ id, away: awayFrom(id) }))
      .filter(({ away }) => away < SPEAKS_UP_WITHIN_M)
      .sort((one, other) => one.away - other.away)
    if (!closest) return
    called.current = { at: now, by: { ...by, [closest.id]: now } }
    onCall(closest.id)
  }, [isListening, now])
}
