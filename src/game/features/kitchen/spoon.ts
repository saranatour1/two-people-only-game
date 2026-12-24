import type { Vector3 } from 'three'
import { PAN_AT } from './places'

/**
 * Where the wooden spoon is while somebody stirs. The hand and the spoon both
 * follow this, so they never let go of each other.
 */

/** Once around the pan. */
const TURN_MS = 1_000
/** How wide the two ends go round, and where the hand is above the pan. */
const SPOON = { tip: 0.045, hand: 0.03, up: 0.2, front: 0.09 }

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How far round it is, in radians. */
export const stirTurn = () =>
  calm() ? 0 : ((performance.now() % TURN_MS) / TURN_MS) * Math.PI * 2

export function spoonTip(into: Vector3) {
  const turn = stirTurn()
  const [x, y, z] = PAN_AT
  return into.set(
    x + Math.sin(turn) * SPOON.tip,
    y + 0.018,
    z + Math.cos(turn) * SPOON.tip,
  )
}

export function spoonHand(into: Vector3) {
  const turn = stirTurn()
  const [x, y, z] = PAN_AT
  return into.set(
    x + Math.sin(turn) * SPOON.hand,
    y + SPOON.up,
    z + SPOON.front + Math.cos(turn) * SPOON.hand,
  )
}
