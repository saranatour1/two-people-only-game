import type { Block } from '../../world/levels'

/** The middle of the closet on the floor of the flat. It opens towards +x. */
export const CLOSET = { x: -6.65, z: -0.95 } as const
export const WIDTH = 1.4
/** Where you stand to open it. */
export const CLOSET_SPOT = { x: -6.1, z: CLOSET.z, y: 2.2 } as const

/** How far the doors swing, in radians: a little further than straight out. */
export const SWING = 1.75
/** Beside each door, out of its way and next to the clothes. */
export const STANDS = [
  { x: -5.25, z: 0.2 },
  { x: -5.25, z: -1.85 },
] as const

/** The open doors. */
export const DOORS: ReadonlyArray<Block> = [1, -1].map((side) => ({
  x: -6,
  z: CLOSET.z + side * (WIDTH / 2 + 0.05),
  w: 0.7,
  d: 0.1,
}))

/** Your own side, unless your partner is standing there already. */
export function standFor(
  outfit: 0 | 1,
  partner: { x: number; z: number } | null,
) {
  const own = STANDS[outfit]
  const isTaken =
    partner !== null && Math.hypot(partner.x - own.x, partner.z - own.z) < 0.7
  return isTaken ? STANDS[outfit ? 0 : 1] : own
}
