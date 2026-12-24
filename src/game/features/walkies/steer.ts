type Point = { x: number; z: number }
/** Whether anybody can stand there. */
export type Free = (x: number, z: number) => boolean

const STEP = 0.2
/** Further than this in one moment, and somebody used the map or a door. */
export const JUMPS_FROM_M = 6
/** How often the way of whoever holds the lead is noted down, in metres. */
const NOTE_WAY_EVERY_M = 0.35
const MOST_CRUMBS = 60

const between = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.z - other.z)

/** Whether the straight way from here to there is open. */
export function isClear(from: Point, to: Point, free: Free): boolean {
  const steps = Math.ceil(between(from, to) / STEP)
  for (let i = 1; i <= steps; i++) {
    const share = i / steps
    if (
      !free(from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share)
    )
      return false
  }
  return true
}

/** How far you get this way before something is there, up to `most`. */
export function reachOf(from: Point, turn: number, most: number, free: Free) {
  let gone = 0
  while (gone < most) {
    const next = gone + STEP
    if (!free(from.x + Math.sin(turn) * next, from.z + Math.cos(turn) * next))
      return gone
    gone = next
  }
  return most
}

/**
 * The place itself, or the closest one around it where somebody can stand.
 * Always finds the same one, so that both screens agree.
 */
export function standable(at: Point, free: Free, most = 5): Point {
  if (free(at.x, at.z)) return at
  for (let away = 0.4; away < most; away += 0.4)
    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * Math.PI * 2
      const near = {
        x: at.x + Math.sin(turn) * away,
        z: at.z + Math.cos(turn) * away,
      }
      if (free(near.x, near.z)) return near
    }
  return at
}

/** Metres to the side, positive to the left, and metres ahead. */
export const placeBeside = (
  { x, z, turn }: Point & { turn: number },
  side: number,
  ahead: number,
): Point => ({
  x: x + Math.cos(turn) * side + Math.sin(turn) * ahead,
  z: z - Math.sin(turn) * side + Math.cos(turn) * ahead,
})

/** So many metres from one place in the direction of another. */
export function toward(from: Point, to: Point, metres: number): Point {
  const far = between(from, to) || 1
  return {
    x: from.x + ((to.x - from.x) / far) * metres,
    z: from.z + ((to.z - from.z) / far) * metres,
  }
}

export type Walking = Point & {
  turn: number
  speed: number
  /** Where whoever holds the lead has been, which is always open ground. */
  crumbs: Array<Point>
}
export const setDown = (at: Point & { turn: number }): Walking => ({
  x: at.x,
  z: at.z,
  turn: at.turn,
  speed: 0,
  crumbs: [],
})

/** Remembers the way. Returns false when they are suddenly somewhere else. */
export function note(pet: Walking, leader: Point): boolean {
  const last = pet.crumbs.at(-1)
  if (last && between(last, leader) > JUMPS_FROM_M) return false
  if (!last || between(last, leader) > NOTE_WAY_EVERY_M) {
    pet.crumbs.push({ x: leader.x, z: leader.z })
    if (pet.crumbs.length > MOST_CRUMBS) pet.crumbs.shift()
  }
  return true
}

const ARRIVED = 0.06
/** It sets off again only for more than this. */
const SETS_OFF_FROM_M = 0.4
const GRIP = 9

/**
 * One frame on the way to a place. Goes straight if that is open, and along the
 * way of the leader if a house is in between.
 */
export function walkTo(
  pet: Walking,
  to: Point,
  free: Free,
  most: number,
  seconds: number,
  /** How fast the place itself moves on, so that nobody trails behind. */
  pace = 0,
) {
  const far = between(pet, to)
  if (far < (pet.speed > 0 || pace > 0 ? ARRIVED : SETS_OFF_FROM_M)) {
    pet.speed = 0
    return
  }
  let next = to
  if (!isClear(pet, to, free)) {
    const { crumbs } = pet
    const seen = crumbs.filter((crumb) => isClear(pet, crumb, free)).at(-1)
    if (seen) next = seen
    // Shut in, by something that was put down around it.
    else if (crumbs.length) {
      const { x, z } = crumbs.at(-1)!
      Object.assign(pet, { x, z, speed: 0 })
      return
    }
  }
  const away = between(pet, next)
  // Slower for the last steps, but it never creeps.
  const goal = Math.min(most, Math.max(0.6, pace + far * 2.6))
  pet.speed += (goal - pet.speed) * (1 - Math.exp(-GRIP * seconds))
  if (away < 0.001) return
  const share = Math.min(1, (pet.speed * seconds) / away)
  pet.x += (next.x - pet.x) * share
  pet.z += (next.z - pet.z) * share
  pet.turn = Math.atan2(next.x - pet.x, next.z - pet.z) || pet.turn
  if (share === 1 && next === to) pet.speed = pace
}
