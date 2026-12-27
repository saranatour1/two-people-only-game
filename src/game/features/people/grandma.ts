import { timeAtHome } from '../../clock.ts'
import { GAME_HOUR } from '../../../../convex/lib/clock.ts'
import type { MoveId } from '../moves/moves'
import type { Whereabouts } from './routes'

export const WINDOW = {
  x: 26.06,
  z: 53,
  y: 2.95,
  turn: -1.386,
  below: { x: 22.3, z: 53.7, reach: 2.2 },
} as const

export const DOORWAY = { x: -4.88, z: -0.56 } as const
export const HER = { x: -4.58, z: -0.56, turn: Math.PI / 2 } as const
export const HER_BLOCK = { x: -4.65, z: -0.56, w: 0.5, d: 0.6 } as const

type Point = readonly [x: number, z: number]
type Stop = {
  at: Point
  stay: number
  turn: number
  does: MoveId
}
type Errand = {
  from: number
  where: string
  way: ReadonlyArray<Point | Stop>
}

const FRONT = [25.4, 57.7] as const
const PACE = 0.85
const CORNER: ReadonlyArray<Point> = [
  [23.6, 56.4],
  [23.2, 48.6],
  [19.5, 44.9],
]
const BACK = [...CORNER].reverse()

export const ERRANDS: ReadonlyArray<Errand> = [
  {
    from: 7.5,
    where: 'at the bakery, before the good rolls are gone',
    way: [
      FRONT,
      ...CORNER,
      { at: [14.4, 44.7], stay: 110, turn: -0.9, does: 'argue' },
      ...BACK,
      FRONT,
    ],
  },
  {
    from: 10.5,
    where: 'downstairs, looking into the bins',
    way: [
      FRONT,
      [24, 56],
      { at: [24, 50.6], stay: 70, turn: 1.755, does: 'rummage' },
      [23, 55],
      { at: [18.8, 59], stay: 80, turn: 1.58, does: 'crossed' },
      FRONT,
    ],
  },
  {
    from: 15.5,
    where: 'outside, telling the caretaker how to do his job',
    way: [
      FRONT,
      [24.6, 60],
      { at: [24.6, 66], stay: 130, turn: 0.4, does: 'point' },
      [24.6, 60],
      FRONT,
    ],
  },
  {
    from: 19.5,
    where: 'on her evening walk to the café',
    way: [
      FRONT,
      ...CORNER,
      [-33, 44.7],
      { at: [-36, 45.2], stay: 100, turn: -0.73, does: 'crossed' },
      [-33, 44.7],
      ...BACK,
      FRONT,
    ],
  },
]

export const CURTAINS_DRAWN_HOURS = [
  { from: 0.5, to: 4.5, asleep: true },
  { from: 13, to: 14.25, asleep: false },
] as const

export const STAIRS_TAKE_S = 15
const HOUR = GAME_HOUR / 1000
const DAY = HOUR * 24

const isStop = (one: Point | Stop): one is Stop => 'stay' in one
const pointOf = (one: Point | Stop) => (isStop(one) ? one.at : one)

const LEGS = ERRANDS.map(({ way }) =>
  way.flatMap((one, index) => {
    const [x, z] = pointOf(one)
    const [ax, az] = pointOf(way[Math.max(0, index - 1)])
    const length = Math.hypot(x - ax, z - az)
    return [
      ...(length
        ? [
            {
              from: [ax, az] as Point,
              to: [x, z] as Point,
              turn: Math.atan2(x - ax, z - az),
              takes: length / PACE,
              does: null,
            },
          ]
        : []),
      ...(isStop(one)
        ? [
            {
              from: one.at,
              to: one.at,
              turn: one.turn,
              takes: one.stay,
              does: one.does,
            },
          ]
        : []),
    ]
  }),
)
export const ERRANDS_TAKE_S = LEGS.map((legs) =>
  legs.reduce((sum, { takes }) => sum + takes, 0),
)

export type HerDay =
  | { at: 'window' }
  | { at: 'home'; asleep: boolean }
  | { at: 'way'; where: string; until: number }
  | { at: 'out'; where: string; until: number; spot: Whereabouts }

type Ties = {
  minds?: boolean
  fetchedAt?: number
}

export function herDay(
  at: number,
  { minds = false, fetchedAt = 0 }: Ties = {},
): HerDay {
  const ahead = timeAtHome(at * 1000) / 1000 - at
  const seconds = at + ahead
  const today = Math.floor(seconds / DAY)
  const hour = (seconds - today * DAY) / HOUR
  const rest = CURTAINS_DRAWN_HOURS.find(
    ({ from, to }) => hour >= from && hour < to,
  )
  if (rest) return { at: 'home', asleep: rest.asleep }
  for (const [index, { from, where }] of ERRANDS.entries()) {
    const start = today * DAY + from * HOUR
    const end = start + ERRANDS_TAKE_S[index]
    if (seconds < start - STAIRS_TAKE_S || seconds >= end + STAIRS_TAKE_S)
      continue
    if (minds || fetchedAt + ahead >= start - STAIRS_TAKE_S) break
    const until = end + STAIRS_TAKE_S - ahead
    if (seconds < start || seconds >= end) return { at: 'way', where, until }
    let left = seconds - start
    const legs = LEGS[index]
    for (const [step, leg] of legs.entries()) {
      if (left >= leg.takes && step < legs.length - 1) {
        left -= leg.takes
        continue
      }
      const share = Math.min(1, left / leg.takes)
      const walks = leg.does === null
      return {
        at: 'out',
        where,
        until,
        spot: {
          x: leg.from[0] + (leg.to[0] - leg.from[0]) * share,
          z: leg.from[1] + (leg.to[1] - leg.from[1]) * share,
          turn: leg.turn,
          speed: walks ? PACE : 0,
          does: leg.does,
          round: (today * ERRANDS.length + index) * 100 + step,
        },
      }
    }
  }
  return { at: 'window' }
}

export const DOOR_OPEN_MS = 40_000
