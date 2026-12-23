import type { Pace } from '../features/moves/movement'

/** Floor plans in metres. The camera looks from +x and +z towards the origin. */

export type Place = 'flat' | 'stairs' | 'town'
type Block = { x: number; z: number; w: number; d: number }
export type Level = {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  blocks: ReadonlyArray<Block>
  start: { x: number; z: number; turn: number }
  /** How far the camera may follow a player towards the edges. */
  camera: { x: number; z: number }
  /** Extra places nobody can stand, for a town with slanted walls. */
  blocked?: (x: number, z: number) => boolean
  /** Faster than indoors, where there is room to run. */
  pace?: Pace
}

export const FLAT = {
  door: { x: -6.3, z: 3.9 },
  computer: { x: -1.9, z: -3.4 },
  trash: { x: 6.2, z: -4.4 },
  boxes: { x: 5.9, z: -3.5 },
  bowl: { x: 6.3, z: -1.9 },
  rug: { x: 3.9, z: 2.3 },
  carrier: { x: -3.4, z: 2.4 },
  toys: { x: -1.6, z: 1.6 },
} as const

/** Where parcels wait, one spot for each kind of item. */
export const parcelSpot = (index: number) => ({
  x: -5.4 + index * 0.72,
  z: 4.6,
})

export const FLAT_LEVEL: Level = {
  bounds: { minX: -7, maxX: 7, minZ: -5, maxZ: 5 },
  blocks: [
    { x: -6.8, z: 2.6, w: 0.4, d: 0.9 }, // shoe rack
    { x: -6.2, z: 1.2, w: 0.85, d: 0.85 }, // armchair
    { x: -6.65, z: -0.95, w: 0.6, d: 1.4 }, // wardrobe
    { x: -6.1, z: -3.9, w: 1.7, d: 2.1 }, // bed
    { x: -4.95, z: -4.7, w: 0.45, d: 0.45 }, // nightstand
    { x: -3.85, z: -3.88, w: 0.38, d: 2.2 }, // bookshelf
    { x: -3.2, z: -4.6, w: 0.5, d: 0.5 }, // plant
    { x: -1.9, z: -4.6, w: 1.6, d: 0.7 }, // desk
    { x: -1.9, z: -4, w: 0.5, d: 0.5 }, // chair
    { x: 1, z: -4.62, w: 0.7, d: 0.7 }, // fridge
    { x: 3.55, z: -4.68, w: 4.4, d: 0.62 }, // counter
    { x: 6.2, z: -4.65, w: 0.45, d: 0.45 }, // trash can
    { x: 3.9, z: -1.7, w: 1.6, d: 1.8 }, // table and chairs
    { x: 0.9, z: 2.3, w: 0.95, d: 2.2 }, // sofa
    { x: 2.5, z: 2.3, w: 0.75, d: 0.75 }, // coffee table
    { x: -0.3, z: -4.72, w: 1.15, d: 0.5 }, // drawers
    { x: 3.9, z: 3.6, w: 0.85, d: 0.95 }, // easy chair
    { x: 4.75, z: 3.75, w: 0.5, d: 0.45 }, // side table
    { x: 6.7, z: 2.3, w: 0.52, d: 2.45 }, // low shelf
  ],
  start: { x: -5.7, z: 3.9, turn: Math.PI / 2 },
  camera: { x: 3.6, z: 2.2 },
}

/** Side by side on the way in, so two people never stand inside each other. */
export const inHall = (outfit: 0 | 1) =>
  outfit ? { ...FLAT_LEVEL.start, x: -4.9, z: 3.3 } : FLAT_LEVEL.start

/** One landing, four front doors, and the stairs down to the street. */
export const doorX = (flat: number) => -3.7 + flat * 2.15
export const STAIRS = { x: 5, z: 0.7 } as const

export const STAIRS_LEVEL: Level = {
  bounds: { minX: -4.9, maxX: 5.8, minZ: -2.2, maxZ: 2.2 },
  blocks: [{ x: 5, z: -1.1, w: 1.8, d: 2.4 }],
  start: { x: 0, z: -1.2, turn: 0 },
  camera: { x: 1.5, z: 0 },
}
