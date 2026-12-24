import { STAYS_AFTER_CALL_MS } from '../../../../convex/lib/care.ts'
import { serverNow } from '../../clock.ts'
import type { Block, Level } from '../../world/levels'
import { isFree, nearestFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import type { Scene } from '../../world/pet-places'

type Stand = Point & { turn: number }
type Called = Stand & {
  at: number
  comes: boolean
  now: () => Stand | null
}

const HEARS_AFTER_MS = 250
const GOES_AFTER_MS = { least: 700, more: 1_100 }
const LISTENS_MS = 2_600

export const goesAt = (at: number) =>
  at + GOES_AFTER_MS.least + (Math.floor(at) % GOES_AFTER_MS.more)

const ARRIVED_AFTER_MS = 400
const STILL = 0.02
const FOLLOWS_FROM_M = 0.7

let called: Called | null = null
let goal: { stand: Stand; at: number } | null = null
let last = { x: 0, z: 0, since: 0 }

export function setCalled(next: Called | null) {
  if (next && next.at !== called?.at) {
    if (!isOn(called)) goal = null
    last = { x: next.x, z: next.z, since: performance.now() }
  }
  called = next
}

const isOn = (call: Called | null) =>
  call !== null && serverNow() - call.at <= STAYS_AFTER_CALL_MS

function follow(from: Stand, now: Stand | null): Stand {
  if (!now) return from
  const time = performance.now()
  if (Math.hypot(now.x - last.x, now.z - last.z) > STILL)
    last = { x: now.x, z: now.z, since: time }
  return time - last.since > ARRIVED_AFTER_MS &&
    Math.hypot(now.x - from.x, now.z - from.z) > FOLLOWS_FROM_M
    ? { x: round(now.x), z: round(now.z), turn: round(now.turn) }
    : from
}
const round = (value: number) => Math.round(value * 100) / 100

export function calledNow(): {
  looksAt: Point | null
  isDeciding: boolean
  goesTo: Stand | null
} {
  if (!called || !isOn(called)) return NOBODY
  const now = called.now()
  if (!called.comes) goal = null
  else if (serverNow() > goesAt(called.at)) {
    const { x, z, turn, at } = called
    const stand = goal?.at === at ? goal.stand : { x, z, turn }
    goal = { stand: follow(stand, now), at }
  }
  const since = serverNow() - called.at
  const hears = since > HEARS_AFTER_MS && since < LISTENS_MS
  return {
    looksAt: hears ? (now ?? called) : null,
    isDeciding: hears && called.comes && !goal,
    goesTo: goal?.stand ?? null,
  }
}
const NOBODY = { looksAt: null, isDeciding: false, goesTo: null }

const SIDES = [
  0,
  0.4,
  -0.4,
  0.8,
  -0.8,
  1.3,
  -1.3,
  1.9,
  -1.9,
  2.5,
  -2.5,
  Math.PI,
]
const NOSE_TO_PERSON_M = 0.12
const FURTHER = [0, 0.25, 0.5, 0.75, 1]

export function comeTo(
  floor: Pick<Level, 'bounds'> & { blocks: ReadonlyArray<Block> },
  them: Stand,
  { radius, reach }: { radius: number; reach: number },
): Scene {
  const level = { ...floor, blocks: [...floor.blocks] }
  for (const more of FURTHER)
    for (const side of SIDES) {
      const way = them.turn + side
      const away = reach + NOSE_TO_PERSON_M + more
      const at = {
        x: them.x + Math.sin(way) * away,
        z: them.z + Math.cos(way) * away,
      }
      if (isFree(level, at, radius)) return facing(at, them)
    }
  return facing(nearestFree(level, them, radius), them)
}

const facing = (at: Point, to: Point): Scene => ({
  ...at,
  turn: Math.atan2(to.x - at.x, to.z - at.z),
})
