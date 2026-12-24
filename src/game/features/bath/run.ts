import { RACES_FOR_MS } from '../../../../convex/lib/bath.ts'
import type { Level } from '../../world/levels'
import { findPath, nearestFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import { FURNITURE, petRadius } from '../../world/pet-places.ts'
import type { Scene } from '../../world/pet-places'
import { HIDEOUTS, tubScene } from './places.ts'

/** Metres a second. */
const SPEED = { climbs: 3.3, big: 3.1 } as const
const JUMP_SECONDS = 0.36
/** How high it goes over the edge of the tub, and over that of anything else. */
const JUMP_HEIGHT = { tub: 0.32, rest: 0.22 }
/** How often it goes over the furniture instead of round it. */
const CHANCE_OVER_FURNITURE = 0.4

/** Where it could turn round. There is hardly a corner it leaves out. */
const CORNERS: ReadonlyArray<Point> = [
  { x: -5.2, z: 2.6 },
  { x: -4.6, z: -1.6 },
  { x: -2.4, z: 3.9 },
  { x: -2, z: -2.6 },
  { x: -1, z: 1 },
  { x: 2.3, z: -3.6 },
  { x: 2, z: 0.2 },
  { x: 5.6, z: -3.4 },
  { x: 5.7, z: 0.4 },
  { x: 2.6, z: 4.2 },
  { x: 5.4, z: 3 },
]

type Stop = Point & { y: number; at: number; over?: number }
export type Track = {
  /** Where it is after a number of seconds. */
  at: (seconds: number) => Point & { y: number; turn: number; runs: boolean }
  /** Where it hides, and when it gets there. */
  end: Scene
  seconds: number
}

/** The same numbers from the same seed, in every browser. */
function seededDice(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** Out of the tub, all over the flat and into a corner, before the panic ends. */
export function trackOf(
  seed: number,
  climbs: boolean,
  floor: Pick<Level, 'bounds' | 'blocks'>,
): Track {
  const random = seededDice(seed)
  const radius = petRadius(climbs)
  const speed = climbs ? SPEED.climbs : SPEED.big
  const longest = RACES_FOR_MS / 1_000
  const tub = tubScene(climbs)
  const stops: Array<Stop> = [{ x: tub.x, z: tub.z, y: tub.y!, at: 0 }]
  const last = () => stops.at(-1)!
  const jump = (to: Point, y: number, over: number) =>
    stops.push({ ...to, y, over, at: last().at + JUMP_SECONDS })
  /** The way to a place on the floor, and how long it takes. */
  const wayTo = (from: Point, to: Point) => {
    const free = nearestFree(floor, to, radius)
    const way = findPath(floor, from, free, radius) ?? []
    let before = from
    let length = 0
    for (const point of way) {
      length += Math.hypot(point.x - before.x, point.z - before.z)
      before = point
    }
    return { way, takes: length / speed }
  }
  const run = (way: ReadonlyArray<Point>) => {
    for (const { x, z } of way) {
      const { x: fromX, z: fromZ, at } = last()
      stops.push({
        x,
        z,
        y: 0,
        at: at + Math.hypot(x - fromX, z - fromZ) / speed,
      })
    }
  }
  const pick = <T>(list: ReadonlyArray<T>) =>
    list[Math.floor(random() * list.length)]

  const end = pick(HIDEOUTS)
  const hideout = { ...end, ...nearestFree(floor, end, radius) }
  jump(nearestFree(floor, tub.foot!, radius), 0, JUMP_HEIGHT.tub)
  for (let tries = 0; tries < 40; tries++) {
    const up =
      climbs && random() < CHANCE_OVER_FURNITURE ? pick(FURNITURE) : null
    const goal = up ?? pick(CORNERS)
    const { way, takes } = wayTo(last(), goal)
    const foot = way.at(-1)
    // Turning round on the spot is no way to run.
    if (!foot || takes < 0.5) continue
    const there = last().at + takes + (up ? JUMP_SECONDS * 2 : 0)
    if (there + wayTo(foot, hideout).takes > longest) break
    run(way)
    if (!up) continue
    jump(up, up.y!, JUMP_HEIGHT.rest)
    jump(foot, 0, JUMP_HEIGHT.rest)
  }
  run(wayTo(last(), hideout).way)

  const { at: seconds } = last()
  return {
    end: hideout,
    seconds,
    at(now) {
      const next = stops.findIndex(({ at }) => at > now)
      if (next < 1)
        return next === 0
          ? { ...stops[0], turn: tub.turn, runs: false }
          : { ...hideout, y: 0, runs: false }
      const [from, to] = [stops[next - 1], stops[next]]
      const share = (now - from.at) / (to.at - from.at)
      return {
        x: from.x + (to.x - from.x) * share,
        z: from.z + (to.z - from.z) * share,
        y:
          from.y +
          (to.y - from.y) * share +
          Math.sin(share * Math.PI) * (to.over ?? 0),
        turn: Math.atan2(to.x - from.x, to.z - from.z),
        runs: true,
      }
    },
  }
}
