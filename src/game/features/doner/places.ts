import { SHOPS, SHOP_IDS } from '../../../../convex/lib/doner.ts'
import type { ShopId } from '../../../../convex/lib/doner'
import type { Block } from '../../world/levels'

/** Measured from the middle of the counter, with z towards the customers. */
export const FRONT = { width: 3.9, depth: 1.72 } as const
export const TABLES = [
  { x: -1.35, z: 2.05 },
  { x: 1.35, z: 2.05 },
] as const
export const BOARD = { x: 2.35, z: 0.75, turn: -0.35 } as const
export const BIN = { x: -2.25, z: 0.1 } as const

/** From a shop's own measurements to those of the town. */
export function inTown(id: ShopId, at: { x: number; z: number }) {
  const { x, z, turn } = SHOPS[id]
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  return { x: x + at.x * cos + at.z * sin, z: z - at.x * sin + at.z * cos }
}

/** Blocks only run north to south, so a shop at an angle is a few short ones. */
const BLOCKS_PER_SHOP = 6
function blocksOf(id: ShopId): Array<Block> {
  const { turn } = SHOPS[id]
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))]
  const width = FRONT.width / BLOCKS_PER_SHOP
  const depth = FRONT.depth + 0.22
  return [
    ...Array.from({ length: BLOCKS_PER_SHOP }, (_, index) => ({
      ...inTown(id, {
        x: (index + 0.5) * width - FRONT.width / 2,
        z: 0.22 - depth / 2,
      }),
      w: width * cos + depth * sin,
      d: width * sin + depth * cos,
      tall: true as const,
    })),
    ...TABLES.map((at) => ({ ...inTown(id, at), w: 0.5, d: 0.5 })),
    { ...inTown(id, BIN), w: 0.4, d: 0.4 },
    { ...inTown(id, BOARD), w: 0.5, d: 0.5 },
  ]
}
export const BLOCKS = SHOP_IDS.flatMap(blocksOf)

export const COUNTERS = SHOP_IDS.map((id) => ({
  id,
  ...inTown(id, { x: 0, z: 0.8 }),
}))
export const TABLE_SPOTS = SHOP_IDS.flatMap((id) =>
  TABLES.map((at, index) => ({ id: `${id}-${index}`, ...inTown(id, at) })),
)
/** Where the map takes you: behind the tables, with the shop in view. */
export const ARRIVALS = SHOP_IDS.map((id) => ({
  id,
  name: SHOPS[id].name,
  ...inTown(id, { x: 0, z: 3.3 }),
}))
