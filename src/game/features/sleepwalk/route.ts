import { HABITS, isWalking } from '../../../../convex/lib/sleepwalk.ts'
import type { HabitId, Night } from '../../../../convex/lib/sleepwalk'
import { FLAT, FLAT_EITHER_WAY } from '../../world/levels.ts'
import { findPath, nearestFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import type { MoveId } from '../moves/moves'
import { PILES } from '../sleep/places.ts'

/** Metres a second. Nobody hurries in their sleep. */
const SLEEPWALK_SPEED = 1.15
const RADIUS = 0.26

/** The flat with everything in it that may stand in the way, there or not. */
export const FLOOR = {
  ...FLAT_EITHER_WAY,
  blocks: [
    ...FLAT_EITHER_WAY.blocks,
    ...PILES.map((pile) => ({ ...pile, w: 0.64, d: 0.64 })),
    { ...FLAT.floorBox, w: 0.6, d: 0.6 },
  ],
}

type Stop = Point & {
  turn: number
  does: MoveId | 'out'
  /** At least this long, in seconds. The last one of a job fills its time. */
  takes: number
  /** They have the trash in their arms on the way here. */
  carries?: true
}

/** Where they stand up from the bed, and get back in. */
export const BEDSIDE = { x: -4.6, z: -2.9 }
const STOPS: Record<HabitId, ReadonlyArray<Stop>> = {
  feed: [
    { x: 3.3, z: -3.98, turn: Math.PI, does: 'rummage', takes: 3 },
    { x: 5.7, z: -1.9, turn: Math.PI / 2, does: 'serve', takes: 3 },
  ],
  dishes: [{ x: 4.27, z: -3.98, turn: Math.PI, does: 'scrub', takes: 4 }],
  trash: [
    { x: 5.5, z: -3.75, turn: 2.2, does: 'bend', takes: 1.5 },
    {
      x: -6.55,
      z: 3.9,
      turn: -Math.PI / 2,
      does: 'out',
      takes: 5,
      carries: true,
    },
  ],
}

type Leg = Point & {
  at: number
  turn: number
  does?: Stop['does']
  carries?: true
}
export type Step = Point & {
  turn: number
  /** Metres a second. */
  speed: number
  does: MoveId | null
  carries: boolean
  /** Downstairs at the bins. */
  isOut: boolean
}

/** Every corner they walk round, and when. The same in both browsers. */
export function routeOf({ at, jobs }: Night): Array<Leg> {
  const legs: Array<Leg> = [{ ...BEDSIDE, at, turn: 0 }]
  const walk = (to: Point, carries?: true) => {
    const start = legs.at(-1)!
    const goal = nearestFree(FLOOR, to, RADIUS)
    for (const { x, z } of findPath(FLOOR, start, goal, RADIUS) ?? [goal]) {
      const from = legs.at(-1)!
      const far = Math.hypot(x - from.x, z - from.z)
      if (far < 0.01) continue
      legs.push({
        x,
        z,
        turn: Math.atan2(x - from.x, z - from.z),
        at: from.at + (far / SLEEPWALK_SPEED) * 1_000,
        ...(carries && { carries }),
      })
    }
  }
  let ends = at
  for (const { id, ms } of HABITS) {
    if (!jobs.includes(id)) continue
    ends += ms
    STOPS[id].forEach(({ turn, does, takes, carries, ...to }, index, all) => {
      walk(to, carries)
      const there = legs.at(-1)!
      const isLast = index === all.length - 1
      legs.push({
        x: there.x,
        z: there.z,
        turn,
        does,
        at: isLast ? ends : there.at + takes * 1_000,
      })
    })
  }
  walk(BEDSIDE)
  return legs
}

let known: Array<{ key: string; route: Array<Leg> }> = []
/** Worked out once for each night. Two people can be about at once. */
function routeFor(night: Night) {
  const key = `${night.at} ${night.jobs}`
  const found = known.find((one) => one.key === key)
  if (found) return found.route
  const route = routeOf(night)
  known = [...known.slice(-1), { key, route }]
  return route
}

/** Where a sleepwalker is. Null once they lie in bed again. */
export function stepAt(night: Night | undefined, now: number): Step | null {
  if (!night || !isWalking(night, now)) return null
  const route = routeFor(night)
  const next = route.findIndex(({ at }) => at > now)
  if (next < 1) return null
  const [from, to] = [route[next - 1], route[next]]
  const { does, turn, carries = false } = to
  if (does)
    return {
      x: to.x,
      z: to.z,
      turn,
      speed: 0,
      does: does === 'out' ? null : does,
      carries: false,
      isOut: does === 'out',
    }
  const share = (now - from.at) / (to.at - from.at)
  return {
    x: from.x + (to.x - from.x) * share,
    z: from.z + (to.z - from.z) * share,
    turn,
    speed: SLEEPWALK_SPEED,
    does: null,
    carries,
    isOut: false,
  }
}
