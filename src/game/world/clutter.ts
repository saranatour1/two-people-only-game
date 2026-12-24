import { findItem } from '../../../convex/lib/catalog.ts'
import { FLAT, parcelSpot } from './levels.ts'
import type { Block } from './levels'

/** Cardboard, toys and parcels that come and go, and are as solid as furniture. */

/** Empty boxes on top of each other, between the trash and the bowl. */
export const BOX_TOWER = { x: 6.7, z: -2.88 } as const

/** Where each toy stands that the cat loves. */
export const TOYS = {
  tree: { x: FLAT.toys.x - 0.86, z: 0.8 },
  castle: { x: FLAT.toys.x, z: 0.9 },
  wand: { x: FLAT.toys.x - 0.15, z: 1.72 },
  mouse: { x: FLAT.toys.x + 0.7, z: 1.5 },
  ball: { x: FLAT.toys.x + 0.65, z: 1.15 },
  flopper: { x: FLAT.toys.x - 0.82, z: 1.27 },
  tunnel: { x: FLAT.toys.x - 0.15, z: 2.3 },
  piano: { x: FLAT.toys.x + 0.7, z: 2 },
} as const
export type ToyId = keyof typeof TOYS
export const TOY_IDS = Object.keys(TOYS) as Array<ToyId>

/** How wide the parcel is that this comes in. A box is deeper than that. */
export const parcelSize = (itemId: string) =>
  findItem(itemId)?.kind === 'toy' ? 0.5 : 0.4
const DEEPER = 1.33

export type Clutter = {
  boxes: number
  parcels: ReadonlyArray<readonly [itemId: string, amount: number]>
  lovedToys: ReadonlyArray<string>
  carrier?: unknown
}

/** Where nobody can walk because of it. */
export const clutterBlocks = ({
  boxes,
  parcels,
  lovedToys,
  carrier,
}: Clutter): Array<Block> => [
  ...(boxes ? [{ ...BOX_TOWER, w: 0.48, d: 0.52 }] : []),
  ...parcels.map(([itemId], index) => ({
    ...parcelSpot(index),
    w: parcelSize(itemId),
    d: parcelSize(itemId) * DEEPER,
  })),
  ...(lovedToys.includes('tree') ? [{ ...TOYS.tree, w: 0.62, d: 0.62 }] : []),
  ...(lovedToys.includes('castle')
    ? [{ ...TOYS.castle, w: 0.96, d: 0.8 }]
    : []),
  ...(lovedToys.includes('tunnel')
    ? [{ ...TOYS.tunnel, w: 0.92, d: 0.42 }]
    : []),
  ...(carrier ? [{ ...FLAT.carrier, w: 0.6, d: 0.6 }] : []),
]
