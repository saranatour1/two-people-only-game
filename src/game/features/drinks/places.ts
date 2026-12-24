import { PUB } from '../../../../convex/lib/drinks.ts'
import type { Block } from '../../world/levels'

/** Measured from the middle of the counter, with z towards the guests. */
export const FRONT = { width: 3.4, depth: 1.6 } as const
export const BARRELS = [
  { x: -1.15, z: 1.5 },
  { x: 1.15, z: 1.5 },
] as const

/** From the pub's own measurements to those of the town. It looks east. */
export const inTown = ({ x, z }: { x: number; z: number }) => ({
  x: PUB.x + z,
  z: PUB.z - x,
})

/** The counter sticks out a little. */
const COUNTER_STICKS_OUT_M = 0.3
export const BLOCKS: ReadonlyArray<Block> = [
  {
    ...inTown({ x: 0, z: (COUNTER_STICKS_OUT_M - FRONT.depth) / 2 }),
    w: FRONT.depth + COUNTER_STICKS_OUT_M,
    d: FRONT.width,
    tall: true,
  },
  ...BARRELS.map((at) => ({ ...inTown(at), w: 0.6, d: 0.6 })),
]
export const COUNTER = inTown({ x: 0, z: 0.9 })
/** Where the map takes you: in front of the barrels. */
export const ARRIVAL = { ...inTown({ x: 0, z: 2.6 }), turn: -Math.PI / 2 }
