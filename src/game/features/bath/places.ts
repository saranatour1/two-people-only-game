import type { Tool } from '../../../../convex/lib/bath'
import { TUB } from '../../world/levels.ts'
import type { Scene } from '../../world/pet-places'

/** The bottom of the tub, for those who can look over the edge from there. */
const BOTTOM = 0.1
/** Small ones stand on a stool in the water. */
const STOOL = 0.24
/** How high the water is. */
export const WATER = 0.34
/** How far the shower head stays above the fur, in metres. */
export const OVER = 0.22
/** How far a hand goes to and fro with what it has in it, in metres. */
export const RUBS: Partial<Record<Tool, number>> = {
  shampoo: 0.034,
  towel: 0.045,
}
/** How thick a towel is with the fur it presses down, in metres. */
export const CLOTH = 0.022

/** Where it jumps in and out, on the side towards the room. */
const FOOT = { x: TUB.x + 0.1, z: TUB.z + TUB.d / 2 + 0.35 }

export const tubScene = (climbs: boolean): Scene => ({
  x: TUB.x,
  z: TUB.z,
  y: climbs ? STOOL : BOTTOM,
  turn: Math.PI / 2,
  on: 'tub',
  foot: FOOT,
})

/** Behind it, with your sleeves rolled up, and at its far end. */
export const WASHER = { x: TUB.x + 0.05, z: TUB.z - 0.68, turn: 0 }
export const HELPER = { x: TUB.x - 1.04, z: TUB.z + 0.1, turn: Math.PI / 2 }

/** What you look at from close by, and from where. */
export const VIEW = {
  at: { x: TUB.x + 0.02, y: 0.62, z: TUB.z },
  way: 0.62,
  away: 2.15,
  above: 0.72,
}

/** Corners to be wet and offended in. */
export const HIDEOUTS: ReadonlyArray<Scene> = [
  { x: 5.6, z: 4.3, turn: -2.3 },
  { x: -3.2, z: -3.6, turn: 0.5 },
]
