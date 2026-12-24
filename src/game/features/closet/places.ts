import type { Block } from '../../world/levels'

export const CLOSET = { x: -6.65, z: -0.95 } as const
export const WIDTH = 1.4
export const CLOSET_SPOT = { x: -6.1, z: CLOSET.z, y: 2.2 } as const

export const DOORS_OPEN_ANGLE = 1.75
export const BESIDE_DOORS = [
  { x: -5.25, z: 0.2 },
  { x: -5.25, z: -1.85 },
] as const

export const OPEN_DOORS: ReadonlyArray<Block> = [1, -1].map((side) => ({
  x: -6,
  z: CLOSET.z + side * (WIDTH / 2 + 0.05),
  w: 0.7,
  d: 0.1,
}))

export function standFor(
  outfit: 0 | 1,
  partner: { x: number; z: number } | null,
) {
  const own = BESIDE_DOORS[outfit]
  const isTaken =
    partner !== null && Math.hypot(partner.x - own.x, partner.z - own.z) < 0.7
  return isTaken ? BESIDE_DOORS[outfit ? 0 : 1] : own
}
