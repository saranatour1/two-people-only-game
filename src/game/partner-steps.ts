import type { Place } from './world/levels.ts'

export type Spot = {
  place: Place
  x: number
  z: number
  turn: number
  carrying: string | null
  gesture?: { id: string; count: number }
}

/** Further than anyone runs between two steps: they were put there. */
const LEAP = 5

/** Where somebody is between two of their steps. */
export function between(from: Spot, to: Spot, share: number): Spot {
  const x = to.x - from.x
  const z = to.z - from.z
  if (from.place !== to.place || Math.hypot(x, z) > LEAP) return from
  const turn = to.turn - from.turn
  return {
    ...from,
    x: from.x + x * share,
    z: from.z + z * share,
    // The short way round.
    turn: from.turn + Math.atan2(Math.sin(turn), Math.cos(turn)) * share,
  }
}
