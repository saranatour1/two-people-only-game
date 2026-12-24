import type { Level } from '../../world/levels.ts'
import type { Seat } from '../../world/seats.ts'
import { FLOORS } from '../../../../convex/lib/museum.ts'
import type { Floor } from '../../../../convex/lib/museum.ts'

/** Where everything is in the museum. Metres, like the maps themselves. */

/** From one floor to the next. */
export const STOREY_HEIGHT_M = 2.9
/** You are on the next floor once you are this far up or down the stairs. */
const NEXT_FLOOR_FROM_M = 1.6

/** The floors lie exactly above each other, so the stairs run through. */
const ROOM = { minX: -6.5, minZ: -4.7 }
/** Along the back wall, from the ground floor up towards the left. */
export const FLIGHT_A = { from: 1.8, to: -2.2, z: -4.02, width: 1.36 }
/** Along the left wall, from the first floor up towards you. */
export const FLIGHT_B = { from: -1.6, to: 2.8, x: -5.82, width: 1.36 }
const RAIL = 0.1

const inside = (value: number, middle: number, width: number) =>
  Math.abs(value - middle) < width / 2
const share = (value: number, { from, to }: { from: number; to: number }) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)))

/** How high the first flight is here above the ground floor, or null beside it. */
const onA = (x: number, z: number) =>
  inside(z, FLIGHT_A.z, FLIGHT_A.width) && x > FLIGHT_A.to && x < FLIGHT_A.from
    ? share(x, FLIGHT_A) * STOREY_HEIGHT_M
    : null
const onB = (x: number, z: number) =>
  inside(x, FLIGHT_B.x, FLIGHT_B.width) && z > FLIGHT_B.from && z < FLIGHT_B.to
    ? share(z, FLIGHT_B) * STOREY_HEIGHT_M
    : null
/** The same steps, seen from the floor they lead up to. */
const below = (height: number | null) =>
  height === null ? null : height - STOREY_HEIGHT_M

/** The railing beside a flight, and the end that you cannot get onto. */
const railA = (end: number) => [
  {
    x: (FLIGHT_A.from + FLIGHT_A.to) / 2,
    z: FLIGHT_A.z + FLIGHT_A.width / 2,
    w: FLIGHT_A.from - FLIGHT_A.to,
    d: RAIL,
  },
  { x: end, z: FLIGHT_A.z, w: RAIL, d: FLIGHT_A.width },
]
const railB = (end: number) => [
  { x: FLIGHT_B.x + FLIGHT_B.width / 2, z: 0.6, w: RAIL, d: 4.4 },
  { x: FLIGHT_B.x, z: end, w: FLIGHT_B.width, d: RAIL },
]

/** The same on every floor, or the picture would jump halfway up. */
const camera = { x: 3.4, z: 2 }

export const DOOR = { x: -6.42, z: 3.1 }
export const DESK = { x: -4.1, z: 0.9 }
export const CLERK = { x: -4.95, z: 0.9 }
export const JACK = { x: -6.4, z: -1.5 }
export const HALL = { x: 4.85, z: -4.1, width: 3, depth: 0.9, height: 2 }
export const ARK = { x: 0.9, z: 0.5, width: 3.4, depth: 1.5 }
export const BEARS = { x: -4.4, z: -4.3, width: 3.4, depth: 0.7 }

export const TRAINS = { x: 4.55, z: -3.75, width: 3.6, depth: 1.7 }
export const CAROUSEL = { x: 5.4, z: 0.1 }
export const BOARD = { x: 0.7, z: 0.7, size: 3.5 }
/** Metres from its edge in which you can play. */
export const PLAYS_WITHIN_M = 1.1
export const fromBoard = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(
    Math.max(0, Math.abs(x - BOARD.x) - BOARD.size / 2),
    Math.max(0, Math.abs(z - BOARD.z) - BOARD.size / 2),
  )
export const DOLL = { x: -3.5, z: -1.7 }
export const ROBOTS = { x: -3.6, z: 3.5 }

export const CHALKBOARD = { x: -3, z: -3.6, width: 3 }
/** A bear at a desk. Strict, but fair. */
export const TEACHER = { x: -1.05, z: -2.7 }
export const BENCHES = [-0.9, 0.9].map((z) => ({ x: -3, z }))
/** The glass front leans out over the street, as it does outside. */
export const GLASS = { from: -0.7, to: 5.1, z: -3.6 }
export const CHESS = { x: 3, z: 1.4 }

/**
 * Lamps, x, y and z, for what deserves one. As many on every floor, because a
 * new number of them makes the picture stop for a moment.
 */
export const LAMPS: Record<Floor, ReadonlyArray<[number, number, number]>> = {
  // Candlelight in Dingley Hall.
  museum: [
    [HALL.x - 0.6, 0.68, HALL.z + 0.45],
    [HALL.x + 0.6, 1.14, HALL.z + 0.45],
    [HALL.x - 0.6, 1.6, HALL.z + 0.45],
  ],
  'museum-up': [
    [TRAINS.x - 0.9, 1.6, TRAINS.z + 0.3],
    [TRAINS.x + 0.9, 1.6, TRAINS.z + 0.3],
    [DOLL.x + 0.3, 1.6, DOLL.z + 0.4],
  ],
  'museum-top': [
    [CHALKBOARD.x - 0.8, 2.3, CHALKBOARD.z + 0.7],
    [CHALKBOARD.x + 0.8, 2.3, CHALKBOARD.z + 0.7],
    [CHESS.x, 1.6, CHESS.z + 0.3],
  ],
}

export const LEVELS: Record<Floor, Level> = {
  museum: {
    bounds: { ...ROOM, maxX: 6.5, maxZ: 4.7 },
    blocks: [
      ...railA(FLIGHT_A.to),
      { x: BEARS.x, z: BEARS.z, w: BEARS.width, d: BEARS.depth },
      { x: DESK.x, z: DESK.z, w: 0.7, d: 2.4 },
      { x: CLERK.x, z: CLERK.z, w: 1, d: 2.4 },
      { x: HALL.x, z: HALL.z + 0.15, w: HALL.width + 0.3, d: HALL.depth + 0.7 },
      { x: ARK.x, z: ARK.z, w: ARK.width, d: ARK.depth },
    ],
    start: { x: -5.6, z: DOOR.z, turn: Math.PI / 2 },
    camera,
    height: (x, z) => onA(x, z) ?? 0,
  },
  'museum-up': {
    bounds: { ...ROOM, maxX: 6.5, maxZ: 4.7 },
    blocks: [
      ...railA(FLIGHT_A.from),
      ...railB(FLIGHT_B.to),
      { x: TRAINS.x, z: TRAINS.z, w: TRAINS.width, d: TRAINS.depth },
      { x: CAROUSEL.x, z: CAROUSEL.z, w: 1.3, d: 1.3 },
      { x: BOARD.x, z: BOARD.z, w: BOARD.size, d: BOARD.size },
      { x: BOARD.x + 2.15, z: BOARD.z + 0.65, w: 0.36, d: 0.36 }, // its die
      { x: DOLL.x, z: DOLL.z, w: 0.95, d: 0.95 },
      { x: ROBOTS.x, z: ROBOTS.z, w: 2.2, d: 0.8 },
    ],
    start: { x: -3, z: FLIGHT_A.z, turn: -Math.PI / 2 },
    camera,
    height: (x, z) => below(onA(x, z)) ?? onB(x, z) ?? 0,
  },
  'museum-top': {
    bounds: { ...ROOM, minZ: -3.6, maxX: 5.3, maxZ: 4.4 },
    blocks: [
      ...railB(FLIGHT_B.from),
      ...BENCHES.map(({ x, z }) => ({ x, z: z - 0.1, w: 1.9, d: 0.95 })),
      { x: TEACHER.x, z: TEACHER.z, w: 0.7, d: 0.6 },
      { x: CHESS.x, z: CHESS.z, w: 1.6, d: 1.6 },
    ],
    start: { x: FLIGHT_B.x, z: 3.4, turn: Math.PI / 2 },
    camera,
    height: (x, z) => below(onB(x, z)) ?? 0,
  },
}

/** The floor someone is on, once they are far enough up or down the stairs. */
export function floorAt(place: Floor, x: number, z: number): Floor {
  const height = LEVELS[place].height!(x, z)
  const at = FLOORS.indexOf(place)
  if (height > NEXT_FLOOR_FROM_M) return FLOORS[at + 1] ?? place
  if (height < -NEXT_FLOOR_FROM_M) return FLOORS[at - 1] ?? place
  return place
}

/** At the ends of the stairs, for whoever would rather press E. */
export const FOOT_A = { x: 2.4, z: FLIGHT_A.z, turn: Math.PI / 2 }
export const HEAD_A = { x: -2.75, z: FLIGHT_A.z, turn: -Math.PI / 2 }
export const FOOT_B = { x: FLIGHT_B.x, z: -2.1, turn: Math.PI }
export const HEAD_B = { x: FLIGHT_B.x, z: 3.35, turn: Math.PI / 2 }

/** Two on each school bench, facing the blackboard. */
export const SEATS: ReadonlyArray<Seat> = BENCHES.flatMap(({ x, z }, row) =>
  [-0.45, 0.45].map((side): Seat => ({
    id: `museum-bench-${row}-${side}`,
    place: 'museum-top',
    group: 'museum-bench',
    pose: 'sit',
    x: x + side,
    z: z + 0.17,
    turn: Math.PI,
    y: 0,
    leave: [
      { x: x + Math.sign(side) * 1.35, z: z + 0.1 },
      { x: x + side, z: z + 0.75 },
    ],
  })),
)

/** The street door, on the long green wall. `turn` faces the street. */
export const ENTRANCE = { x: -90.8, z: -152.2, turn: 2.674 }
/** In front of it, on your way out. */
export const OUTSIDE_MUSEUM = {
  x: ENTRANCE.x + Math.sin(ENTRANCE.turn) * 2.6,
  z: ENTRANCE.z + Math.cos(ENTRANCE.turn) * 2.6,
  turn: ENTRANCE.turn,
}
