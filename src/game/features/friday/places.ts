import type { Block } from '../../world/levels'
import type { Seat } from '../../world/seats'

export const TABLE = {
  x: 16.6,
  z: 79.2,
  wide: 0.7,
  long: 2.9,
  top: 0.58,
} as const
export const BENCH = { away: 0.8, deep: 0.32, long: 2.9, top: 0.44 } as const
export const GROUP = 'friday-table'

const PLACES = [-1.05, -0.35, 0.35, 1.05]
const BEHIND_M = 0.8
const SEAT_Y = 0.04

export const BLOCKS: ReadonlyArray<Block> = [
  { x: TABLE.x, z: TABLE.z, w: TABLE.wide, d: TABLE.long },
  ...[-1, 1].map((side) => ({
    x: TABLE.x + side * BENCH.away,
    z: TABLE.z,
    w: BENCH.deep,
    d: BENCH.long,
  })),
]

export const SEATS: ReadonlyArray<Seat> = PLACES.map((along, index) => ({
  id: `${GROUP}-${index}`,
  place: 'town',
  group: GROUP,
  pose: 'sit',
  x: TABLE.x + BENCH.away,
  z: TABLE.z + along,
  turn: -Math.PI / 2,
  y: SEAT_Y,
  leave: [{ x: TABLE.x + BENCH.away + BEHIND_M, z: TABLE.z + along }],
}))

type Point = readonly [x: number, z: number]
const TO_THE_WALL: ReadonlyArray<Point> = [
  [19.2, 76.9],
  [15, 76.9],
]
const BEHIND_REGULARS = TABLE.x - BENCH.away - BEHIND_M
export const behindRegular = ({ z }: { z: number }) => ({
  x: BEHIND_REGULARS,
  z,
  turn: Math.PI / 2,
})
const seatOf = (along: number): ReadonlyArray<Point> => {
  const z = TABLE.z + along
  return [
    [BEHIND_REGULARS, z],
    [TABLE.x - BENCH.away, z],
  ]
}
export const REGULAR_SEAT = { y: SEAT_Y, pose: 'sit' } as const
export const REGULARS: Readonly<
  Record<string, { leavesFrom: 'start' | 'end'; way: ReadonlyArray<Point> }>
> = {
  baker: {
    leavesFrom: 'end',
    way: [[17, 46], [18.9, 50], [20.6, 70], ...TO_THE_WALL, ...seatOf(0.9)],
  },
  pharmacist: {
    leavesFrom: 'start',
    way: [
      [28, 43.4],
      [22.6, 45.4],
      [21, 47.5],
      [20.6, 70],
      ...TO_THE_WALL,
      ...seatOf(0),
    ],
  },
  caretaker: {
    leavesFrom: 'end',
    way: [[21.5, 73], ...TO_THE_WALL, ...seatOf(-0.9)],
  },
}
