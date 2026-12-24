import type { BagSize } from '../../../../convex/lib/sleep'
import type { Block } from '../../world/levels'

/** What was gathered for each player waits at the foot of the bed. */
export const PILES = [
  { x: -5.96, z: -2.46 },
  { x: -5.32, z: -2.46 },
] as const
const SIDE = 0.32
/** From the middle of a pile: two and two, each with room for itself. */
export const IN_PILE = [
  { x: -SIDE / 2, z: 0.16 },
  { x: SIDE / 2, z: 0.16 },
  { x: -SIDE / 2, z: -0.16 },
  { x: SIDE / 2, z: -0.16 },
] as const

/** Garden gnomes keep watch beside the bookshelf. */
const GNOMES = { x: -4.02, z: -2.5, inRow: 4, apart: 0.24 } as const
export const gnomeAt = (index: number) => ({
  x: GNOMES.x + (index % GNOMES.inRow) * GNOMES.apart,
  z: GNOMES.z + Math.floor(index / GNOMES.inRow) * GNOMES.apart,
})
/** Where the bag of bottles stands, between the front door and the shoes. */
export const BAG_SPOT = { x: -6.75, z: 3.33 } as const

/** How much of the floor it takes, by size. */
const BAG_ROOM = [
  { w: 0.2, d: 0.28 },
  { w: 0.22, d: 0.38 },
  { w: 0.32, d: 0.52 },
] as const

/** Where nobody can walk because of it. */
export const blocksOf = (home: {
  piles: ReadonlyArray<{ of: 0 | 1; pile: ReadonlyArray<unknown> }>
  gnomes: number
  /** How large the bag is, or null without one. */
  bag: BagSize | null
}): Array<Block> => [
  ...home.piles
    .filter(({ pile }) => pile.length > 0)
    .map(({ of }) => ({ ...PILES[of], w: SIDE * 2, d: SIDE * 2 })),
  ...Array.from({ length: home.gnomes }, (_, index) => ({
    ...gnomeAt(index),
    w: 0.2,
    d: 0.2,
  })),
  ...(home.bag === null ? [] : [{ ...BAG_SPOT, ...BAG_ROOM[home.bag] }]),
]
