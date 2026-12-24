import { GAME_HOUR } from '../../../../convex/lib/clock.ts'
import type { MoveId } from '../moves/moves'
import type { Whereabouts } from './routes'

/** Her bay window hangs on the front of your building, on the first floor. */
export const WINDOW = {
  x: 26.06,
  z: 53,
  y: 2.95,
  /** Out of the wall and over the street. */
  turn: -1.386,
  /** Where you stand to talk up to her. */
  below: { x: 22.3, z: 56.4 },
} as const

/** Her front door, on your landing. */
export const DOORWAY = { x: -4.88, z: -0.56 } as const
/** Where she stands in it, and what she takes up of the landing. */
export const HER = { x: -4.58, z: -0.56, turn: Math.PI / 2 } as const
export const HER_BLOCK = { x: -4.65, z: -0.56, w: 0.5, d: 0.6 } as const

type Point = readonly [x: number, z: number]
type Stop = {
  at: Point
  /** Seconds she stays there. */
  stay: number
  turn: number
  does: MoveId
}
type Errand = {
  /** The hour of the game's day at which she leaves the house. */
  from: number
  /** Where she is, for whoever rings at her door. */
  where: string
  way: ReadonlyArray<Point | Stop>
}

/** In front of the house. She is not in a hurry. */
const FRONT = [25.4, 57.7] as const
const PACE = 0.85
/** Around the corner, past the tree and the glass container. */
const CORNER: ReadonlyArray<Point> = [
  [23.6, 56.4],
  [23.2, 48.6],
  [19.5, 44.9],
]
const BACK = [...CORNER].reverse()

/** What she leaves her window for. All of it is on open ground. */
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
    // Somebody has to check what you threw away, and what you are up to.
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

/** Hours at which her curtains are drawn. The second one is the Mittagsruhe. */
export const CURTAINS_DRAWN_HOURS = [
  { from: 0.5, to: 4.5, asleep: true },
  { from: 13, to: 14.25, asleep: false },
] as const

/** Seconds from her window to the street. The stairs are steep. */
export const STAIRS_TAKE_S = 15
const HOUR = GAME_HOUR / 1000
const DAY = HOUR * 24

const isStop = (one: Point | Stop): one is Stop => 'stay' in one
const pointOf = (one: Point | Stop) => (isStop(one) ? one.at : one)

/** The way as pieces that take some time, one after the other. */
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
/** How long each errand takes, in seconds. */
export const ERRANDS_TAKE_S = LEGS.map((legs) =>
  legs.reduce((sum, { takes }) => sum + takes, 0),
)

export type HerDay =
  /** Where she can see everything. */
  | { at: 'window' }
  /** Behind drawn curtains. She still opens the door. */
  | { at: 'home'; asleep: boolean }
  /** On the stairs, between her window and the street. */
  | { at: 'way'; where: string; until: number }
  | { at: 'out'; where: string; until: number; spot: Whereabouts }

/** What keeps her at home when she would go out. */
type Ties = {
  /** She minds your pet, and never leaves it alone. */
  minds?: boolean
  /** When you fetched it, in seconds. She does not go out late. */
  fetchedAt?: number
}

/**
 * What she is up to at a moment, in seconds. Like the routes, it follows from
 * the clock alone, so both players see the same.
 */
export function herDay(
  seconds: number,
  { minds = false, fetchedAt = 0 }: Ties = {},
): HerDay {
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
    if (minds || fetchedAt >= start - STAIRS_TAKE_S) break
    const until = end + STAIRS_TAKE_S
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

/** Milliseconds that her door stays open after somebody rang or spoke. */
export const DOOR_OPEN_MS = 40_000
