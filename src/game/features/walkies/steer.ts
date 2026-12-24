type Point = { x: number; z: number }
export type Free = (x: number, z: number) => boolean

const STEP = 0.2
export const JUMPS_FROM_M = 6
const NOTE_WAY_EVERY_M = 0.35
const MOST_CRUMBS = 60

const between = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.z - other.z)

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

export const placeBeside = (
  { x, z, turn }: Point & { turn: number },
  side: number,
  ahead: number,
): Point => ({
  x: x + Math.cos(turn) * side + Math.sin(turn) * ahead,
  z: z - Math.sin(turn) * side + Math.cos(turn) * ahead,
})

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
  crumbs: Array<Point>
}
export const setDown = (at: Point & { turn: number }): Walking => ({
  x: at.x,
  z: at.z,
  turn: at.turn,
  speed: 0,
  crumbs: [],
})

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
const SETS_OFF_FROM_M = 0.4
const GRIP = 9

export function walkTo(
  pet: Walking,
  to: Point,
  free: Free,
  most: number,
  seconds: number,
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
    else if (crumbs.length) {
      const { x, z } = crumbs.at(-1)!
      Object.assign(pet, { x, z, speed: 0 })
      return
    }
  }
  const away = between(pet, next)
  const goal = Math.min(most, Math.max(0.6, pace + far * 2.6))
  pet.speed += (goal - pet.speed) * (1 - Math.exp(-GRIP * seconds))
  if (away < 0.001) return
  const share = Math.min(1, (pet.speed * seconds) / away)
  pet.x += (next.x - pet.x) * share
  pet.z += (next.z - pet.z) * share
  pet.turn = Math.atan2(next.x - pet.x, next.z - pet.z) || pet.turn
  if (share === 1 && next === to) pet.speed = pace
}
