import { doorX } from '../../../convex/lib/visits.ts'
import { FLOORS } from '../../../convex/lib/museum.ts'
import type { Floor } from '../../../convex/lib/museum.ts'
import type { Pace } from '../features/moves/movement'

export type Place =
  | 'flat'
  | 'visit'
  | 'stairs'
  | 'town'
  | 'jail'
  | 'store'
  | 'permit-office'
  | 'work-office'
  | 'bowling'
  | Floor
export const DRAWN_BY_FEATURES: ReadonlyArray<Place> = [
  'visit',
  'store',
  'permit-office',
  'work-office',
  'bowling',
  ...FLOORS,
]
export const CAMERA_FROM_TARGET = { x: 3.9, y: 4.1, z: 5.4 } as const
export type Block = {
  x: number
  z: number
  w: number
  d: number
  toe?: string
  tall?: true
}
export type Level = {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  blocks: ReadonlyArray<Block>
  start: { x: number; z: number; turn: number }
  camera: { x: number; z: number }
  blocked?: (x: number, z: number) => boolean
  height?: (x: number, z: number) => number
  pace?: Pace
}

export const areJoined = (one: Place, other: Place) =>
  one.startsWith('museum') && other.startsWith('museum')

export const SHARED_PLACES = {
  door: { group: 'door', name: 'Front door', x: -6.3, z: 3.9, y: 2.3 },
  bed: { group: 'bed', name: 'Bed', x: -4.8, z: -3.2, y: 2.15 },
  sofa: { group: 'sofa', name: 'Sofa', x: 1.6, z: 2.3, y: 2.15 },
  computer: { group: 'computer', name: 'Computer', x: -1.9, z: -3.4, y: 1.75 },
  phone: { group: 'phone', name: 'Phone', x: -0.3, z: -4.1, y: 1.6 },
  shelf: { group: 'shelf', name: 'Shelf', x: 6.1, z: 2.3, y: 1.2 },
  trash: { group: 'trash', name: 'Trash', x: 6.2, z: -4.4, y: 1.05 },
  window: { group: 'window', name: 'Window', x: 4.5, z: -4, y: 2.15 },
} as const

export const FLAT = {
  boxes: { x: 5.9, z: -3.5 },
  bowl: { x: 6.3, z: -1.9 },
  rug: { x: 3.9, z: 2.3 },
  floorBox: { x: 4.5, z: 1.85, turn: 0.35 },
  carrier: { x: -3.4, z: 2.4 },
  toys: { x: -1.6, z: 1.6 },
} as const

export const parcelSpot = (index: number) => ({
  x: -5.4 + index * 0.72,
  z: 4.6,
})

export const TUB = { x: 0.5, z: -1.9, w: 1.5, d: 0.8, h: 0.5 } as const

export const FLAT_LEVEL: Level = {
  bounds: { minX: -7, maxX: 7, minZ: -5, maxZ: 5 },
  blocks: [
    { x: -6.8, z: 2.6, w: 0.4, d: 0.9 },
    { x: -6.65, z: -0.95, w: 0.6, d: 1.4 },
    { x: -6.6, z: -2.25, w: 0.45, d: 0.45 },
    { x: -6.1, z: -3.9, w: 1.7, d: 2.1, toe: 'bed' },
    { x: -4.95, z: -4.7, w: 0.45, d: 0.45 },
    { x: -3.85, z: -3.88, w: 0.38, d: 2.2 },
    { x: -3.2, z: -4.6, w: 0.5, d: 0.5 },
    { x: -1.9, z: -4.6, w: 1.6, d: 0.7 },
    { x: -1.9, z: -4, w: 0.5, d: 0.5 },
    { x: 1, z: -4.62, w: 0.7, d: 0.7 },
    { x: 3.55, z: -4.68, w: 4.4, d: 0.62 },
    { x: 6.3, z: -4.72, w: 0.72, d: 0.36 },
    { x: 3.9, z: -1.7, w: 1.6, d: 2.16, toe: 'dining table' },
    { x: 0.9, z: 2.3, w: 0.95, d: 2.2 },
    { x: 2.5, z: 2.3, w: 0.75, d: 0.75, toe: 'coffee table' },
    { x: -0.3, z: -4.72, w: 1.15, d: 0.5 },
    { x: TUB.x, z: TUB.z, w: TUB.w, d: TUB.d, toe: 'bathtub' },
    { x: 3.9, z: 3.6, w: 0.85, d: 0.95 },
    { x: 4.75, z: 3.75, w: 0.5, d: 0.45 },
    { x: 6.7, z: 2.3, w: 0.52, d: 2.45 },
    { x: 6.78, z: 0.3, w: 0.32, d: 0.42 },
    { x: 6.5, z: 4.42, w: 0.55, d: 0.55 },
    { x: -6.72, z: -0.02, w: 0.3, d: 0.3 },
  ],
  start: { x: -5.7, z: 3.9, turn: Math.PI / 2 },
  camera: { x: 6.2, z: 3 },
}

export const ARMCHAIR = {
  front: { x: -6.2, z: 1.2, w: 0.85, d: 0.85 },
  aside: { x: -4.35, z: 0.95, w: 0.85, d: 0.85, toe: 'armchair' },
} satisfies Record<string, Block>
export const FLAT_EITHER_WAY: Level = {
  ...FLAT_LEVEL,
  blocks: [...FLAT_LEVEL.blocks, ...Object.values(ARMCHAIR)],
}

export const inHall = (outfit: 0 | 1) =>
  outfit ? { ...FLAT_LEVEL.start, x: -4.9, z: 3.3 } : FLAT_LEVEL.start

export const beside = (
  spot: { x: number; z: number; turn: number },
  outfit: 0 | 1,
) => ({
  ...spot,
  x: spot.x + Math.cos(spot.turn) * 0.9 * outfit,
  z: spot.z - Math.sin(spot.turn) * 0.9 * outfit,
})

export { doorX }
export const STAIRS = {
  x: 5,
  width: 1.8,
  steps: 8,
  rise: 0.17,
  tread: 0.28,
} as const
export const HALL = {
  floor: -STAIRS.steps * STAIRS.rise,
  back: -3.5,
  door: { x: STAIRS.x, z: -3.1 },
} as const
export const stairsHeight = (x: number, z: number) =>
  Math.abs(x - STAIRS.x) < STAIRS.width / 2
    ? Math.max(HALL.floor, Math.min(0, (z / STAIRS.tread) * STAIRS.rise))
    : 0
export const mailboxOf = (flat: number) =>
  ({
    group: 'mailbox',
    name: 'Mailbox',
    x: doorX(flat) + DOOR_TO_MAILBOX_M,
    z: -1.7,
    y: 1.75,
    reach: 1,
  }) as const
export const DOOR_TO_MAILBOX_M = 1.15

export const onLanding = (flat: number, outfit: 0 | 1) => ({
  x: doorX(flat) + (outfit ? 0.4 : -0.4),
  z: -1.2,
  turn: 0,
})
export const inFrontDoor = (outfit: 0 | 1) => ({
  x: STAIRS.x + (outfit ? 0.36 : -0.36),
  z: -2.8,
  turn: 0,
})

export const LANDING = { back: -2.2, right: STAIRS.x - STAIRS.width / 2 }
export const STAIRS_LEVEL: Level = {
  bounds: { minX: -4.9, maxX: 5.8, minZ: HALL.back, maxZ: 2.2 },
  blocks: [
    { x: -0.4, z: (HALL.back + LANDING.back) / 2, w: 9, d: 1.3 },
    { x: LANDING.right, z: -1.1, w: 0.1, d: 2.3 },
    { x: -4.6, z: -1.9, w: 0.3, d: 0.3 },
  ],
  start: { x: 0, z: -1.2, turn: 0 },
  camera: { x: 4, z: 1.5 },
  height: stairsHeight,
}

const BARS = { x: 0, z: 1.9, w: 4.8, d: 0.1 }
export const behindBars = ({ z }: { z: number }) => z < BARS.z
export const JAIL_LEVEL: Level = {
  bounds: { minX: -2.4, maxX: 2.4, minZ: -1.9, maxZ: 3.7 },
  blocks: [
    BARS,
    { x: 1.3, z: -1.45, w: 2.05, d: 0.84 },
    { x: -1.95, z: -0.8, w: 0.84, d: 2.05 },
    { x: -2.1, z: 1.15, w: 0.55, d: 0.6 },
    { x: -1.6, z: 3.45, w: 1.5, d: 0.4 },
  ],
  start: { x: 0.2, z: 0.9, turn: Math.PI },
  camera: { x: 0.4, z: 0.9 },
}
export const STORE_LEVEL: Level = {
  bounds: { minX: -8, maxX: 8, minZ: -6, maxZ: 6 },
  blocks: [
    { x: -7.3, z: -1.95, w: 1.4, d: 5.5 },
    { x: -7.4, z: 1.75, w: 1, d: 1 },
    { x: -4.2, z: -5.6, w: 3.8, d: 0.8 },
    { x: 0.5, z: -5.55, w: 4.4, d: 0.9 },
    { x: 5.8, z: -5.3, w: 3.4, d: 1.3 },
    { x: -0.6, z: -2.9, w: 7, d: 1.1 },
    { x: -0.6, z: 0.3, w: 7, d: 1.1 },
    { x: 3.22, z: 0.3, w: 0.56, d: 0.62 },
    { x: 6, z: -0.9, w: 1.1, d: 4.6 },
    { x: 0.4, z: 3.7, w: 0.75, d: 2.4 },
    { x: -0.4, z: 3.9, w: 0.85, d: 1.3 },
    { x: 4.4, z: 3.7, w: 0.75, d: 2.4 },
    { x: 6.4, z: 2.6, w: 3, d: 1.1 },
    { x: -3.6, z: 3.3, w: 1.1, d: 1.1 },
    { x: -5.3, z: 5.6, w: 0.6, d: 0.5 },
  ],
  start: { x: -6.7, z: 4, turn: Math.PI / 2 },
  camera: { x: 4.4, z: 2.8 },
}
export const inStore = (outfit: 0 | 1) => ({
  ...STORE_LEVEL.start,
  x: STORE_LEVEL.start.x + outfit * 0.9,
})

export const OFFICE_LEVEL: Level = {
  bounds: { minX: -5, maxX: 5, minZ: -3.6, maxZ: 3.6 },
  blocks: [
    { x: 2.9, z: -1.95, w: 3, d: 0.8 },
    { x: 2.9, z: -2.9, w: 4.2, d: 1.2 },
    { x: -3.6, z: -2.95, w: 1.9, d: 1.1 },
    { x: -0.9, z: -3.3, w: 1.5, d: 0.6 },
    { x: -4.6, z: -0.4, w: 0.7, d: 2.7 },
    { x: -4.6, z: 1.6, w: 0.5, d: 0.5 },
    { x: 0.4, z: 1.3, w: 1.9, d: 0.9 },
    { x: 4.6, z: 3.1, w: 0.6, d: 0.6 },
  ],
  start: { x: -3.9, z: 2.8, turn: Math.PI / 2 },
  camera: { x: 2, z: 1.2 },
}
export const inOffice = (outfit: 0 | 1) => ({
  ...OFFICE_LEVEL.start,
  x: OFFICE_LEVEL.start.x + outfit * 0.9,
})

export const inCell = (outfit: 0 | 1) => ({
  ...JAIL_LEVEL.start,
  x: JAIL_LEVEL.start.x + outfit * 0.9,
})
