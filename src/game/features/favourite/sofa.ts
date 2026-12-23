import type { Point } from '../../world/path'

/** How far in front of the sofa it walks up and down. */
const FRONT_X = 1.85
/** In front of each of the two seats. */
const SIDES = [1.98, 2.62] as const
const MIDDLE = 2.3
/** It looks at the two of you, with its back to the table. */
const FACING = -Math.PI / 2

/** Where it stands, by the seconds that are left. */
const WALK = [
  { left: 5.2, z: MIDDLE },
  { left: 3.4, z: SIDES[0] },
  { left: 1.4, z: SIDES[1] },
  { left: -Infinity, z: MIDDLE },
] as const

/**
 * To one of you, to the other one, and back between you. The same on both
 * screens, because it only depends on when it has to be done.
 */
export function pacing(leftMs: number): Point & { turn: number } {
  const { z } = WALK.find(({ left }) => leftMs / 1_000 > left)!
  return { x: FRONT_X, z, turn: FACING }
}

/**
 * Both faces, and the pet from behind, which has all the time in the world. A
 * little to the left, to leave room for the card about it.
 */
export const SOFA_VIEW = {
  at: { x: 1.3, y: 0.7, z: 1.95 },
  way: Math.PI / 2,
  away: 4.1,
  above: 0.75,
}
