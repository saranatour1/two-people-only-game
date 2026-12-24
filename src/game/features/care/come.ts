import { STAYS_AFTER_CALL_MS } from '../../../../convex/lib/care.ts'
import { serverNow } from '../../clock.ts'
import type { Block, Level } from '../../world/levels'
import { isFree, nearestFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import type { Scene } from '../../world/pet-places'

type Stand = Point & { turn: number }
type Called = Stand & {
  /** When, by the server's clock. */
  at: number
  /** False when it only looks up. */
  comes: boolean
  /** Whoever calls, as this screen has them right now. Null once they have left. */
  now: () => Stand | null
}

/** It looks up at once, and gets going when it feels like it. */
const HEARS_AFTER_MS = 250
const GOES_AFTER_MS = { least: 700, more: 1_100 }
const LISTENS_MS = 2_600

/** When it sets off. From the moment of the call, so that both screens agree. */
export const goesAt = (at: number) =>
  at + GOES_AFTER_MS.least + (Math.floor(at) % GOES_AFTER_MS.more)

/** Whoever has stood still for this long has arrived somewhere. */
const ARRIVED_AFTER_MS = 400
const STILL = 0.02
/** It does not get up again for less than this, in metres. */
const FOLLOWS_FROM_M = 0.7

let called: Called | null = null
/** Where it goes, and for which call. Only ever somewhere they stood still. */
let goal: { stand: Stand; at: number } | null = null
let last = { x: 0, z: 0, since: 0 }

export function setCalled(next: Called | null) {
  if (next && next.at !== called?.at) {
    // It may be with you already, and does not leave because you call again.
    if (!isOn(called)) goal = null
    last = { x: next.x, z: next.z, since: performance.now() }
  }
  called = next
}

const isOn = (call: Called | null) =>
  call !== null && serverNow() - call.at <= STAYS_AFTER_CALL_MS

/** Goes after somebody who walked on, but not after every step of theirs. */
function follow(from: Stand, now: Stand | null): Stand {
  if (!now) return from
  const time = performance.now()
  if (Math.hypot(now.x - last.x, now.z - last.z) > STILL)
    last = { x: now.x, z: now.z, since: time }
  return time - last.since > ARRIVED_AFTER_MS &&
    Math.hypot(now.x - from.x, now.z - from.z) > FOLLOWS_FROM_M
    ? // As exact as the partner's browser hears it, or the two would differ.
      { x: round(now.x), z: round(now.z), turn: round(now.turn) }
    : from
}
const round = (value: number) => Math.round(value * 100) / 100

/**
 * Who calls the pet right now, for the pet: whom it looks at while it listens,
 * and whom it goes to once it has made up its mind.
 */
export function calledNow(): {
  looksAt: Point | null
  /** It will come, and has not set off yet. */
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

/** To the side of where they look, in radians. The first that is free wins. */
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
/** From its nose to them, and further where a sofa is in between, in metres. */
const NOSE_TO_PERSON_M = 0.12
const FURTHER = [0, 0.25, 0.5, 0.75, 1]

/**
 * Where it comes to: in front of them, looking up. The same on both screens, so
 * it does not ask where other people are.
 */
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
