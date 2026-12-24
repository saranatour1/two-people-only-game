import type { Tool } from '../../../../convex/lib/bath'
import { TUB } from '../../world/levels.ts'
import type { Scene } from '../../world/pet-places'

const TUB_BOTTOM_Y = 0.1
const STOOL_HEIGHT_M = 0.24
export const WATER_HEIGHT_M = 0.34
export const SHOWER_ABOVE_FUR_M = 0.22
export const RUB_LENGTH_M: Partial<Record<Tool, number>> = {
  shampoo: 0.034,
  towel: 0.045,
}
export const TOWEL_THICKNESS_M = 0.038

const BESIDE_TUB = { x: TUB.x + 0.1, z: TUB.z + TUB.d / 2 + 0.35 }

export const tubScene = (climbs: boolean): Scene => ({
  x: TUB.x,
  z: TUB.z,
  y: climbs ? STOOL_HEIGHT_M : TUB_BOTTOM_Y,
  turn: Math.PI / 2,
  on: 'tub',
  foot: BESIDE_TUB,
})

export const WASHER_STANDS = { x: TUB.x + 0.05, z: TUB.z - 0.68, turn: 0 }
export const HELPER = { x: TUB.x - 1.04, z: TUB.z + 0.1, turn: Math.PI / 2 }

export const WASHING_VIEW = {
  at: { x: TUB.x + 0.02, y: 0.62, z: TUB.z },
  way: 0.62,
  away: 2.15,
  above: 0.72,
}

export const HIDEOUTS: ReadonlyArray<Scene> = [
  { x: 5.6, z: 4.3, turn: -2.3 },
  { x: -3.2, z: -3.6, turn: 0.5 },
]
