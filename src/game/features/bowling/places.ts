import type { Level } from '../../world/levels.ts'
import type { Seat } from '../../world/seats.ts'
import { LANE, PIN_SPOTS, acrossAt } from '../../../../convex/lib/bowling.ts'

export const ROOM = { minX: -6.5, maxX: 4.8, maxZ: 6.4, back: -14.4 }
export const LANES_APART_M = 1.8
export const LANE_X = 0.9
export const OTHER_LANES = [-3, -2, -1, 1].map(
  (at) => LANE_X + at * LANES_APART_M,
)
export const PIT_Z = -(PIN_SPOTS.at(-1)!.y + 0.3)

export const COUNTER = { x: -4.6, z: 3.1, width: 0.7, depth: 2.6 }
export const CLERK = { x: -5.55, z: 3.1 }
export const DOOR = { x: -6.42, z: 5.5 }
export const RACK = { x: LANE_X - LANES_APART_M / 2, z: 1.5, w: 0.42, d: 1.5 }
export const BENCH = { x: 2.2, z: 4.9, width: 2.2, depth: 0.5 }
export const TABLE = { x: 0.2, z: 5 }

const STANDS_AT_Z = 0.55
export const LINE = { x: LANE_X, z: STANDS_AT_Z }
export const standFor = (place: number) => ({
  x: LANE_X + acrossAt(place),
  z: STANDS_AT_Z,
  turn: Math.PI,
})
export const seesLane = ({ x }: { x: number }) => x > -2.6

export const LEVEL: Level = {
  bounds: { minX: ROOM.minX, maxX: ROOM.maxX, minZ: 0, maxZ: ROOM.maxZ },
  blocks: [
    { x: COUNTER.x, z: COUNTER.z, w: COUNTER.width, d: COUNTER.depth },
    { x: -5.6, z: COUNTER.z, w: 1.8, d: COUNTER.depth },
    { x: RACK.x, z: RACK.z, w: RACK.w, d: RACK.d, toe: 'ball rack' },
    { x: BENCH.x, z: BENCH.z, w: BENCH.width, d: BENCH.depth },
    { x: TABLE.x, z: TABLE.z, w: 0.6, d: 0.6 },
  ],
  start: { x: -5.6, z: DOOR.z, turn: Math.PI / 2 },
  camera: { x: 2.4, z: 3.4 },
}

export const SEATS: ReadonlyArray<Seat> = [-0.75, 0, 0.75].map((side) => ({
  id: `bowling-bench-${side}`,
  place: 'bowling',
  group: 'bowling-bench',
  pose: 'sit',
  x: BENCH.x + side,
  z: BENCH.z - 0.08,
  turn: Math.PI,
  y: 0.05,
  leave: [
    { x: BENCH.x + side, z: BENCH.z - 0.75 },
    { x: BENCH.x + side, z: BENCH.z - 1.1 },
  ],
}))

export const ENTRANCE = { x: -70.95, z: -60.05, turn: 1.63 }
export const OUTSIDE = {
  x: ENTRANCE.x + Math.sin(ENTRANCE.turn) * 2.8,
  z: ENTRANCE.z + Math.cos(ENTRANCE.turn) * 2.8,
  turn: ENTRANCE.turn,
}

export const GUTTER_X = LANE.width / 2 + LANE.gutter / 2
