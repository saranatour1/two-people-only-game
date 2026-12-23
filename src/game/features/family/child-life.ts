import type { Block, Level } from '../../world/levels'
import { findPath, nearestFree } from '../../world/path.ts'
import type { Point } from '../../world/path.ts'

/** Its bed stands behind the sofa. It is made, which is how you know it is new. */
export const BED: Block = { x: 0.02, z: 2.3, w: 0.74, d: 1.5 }

export const RADIUS = 0.2
const SPEED = 1.15
/** It changes its mind this often. */
const STAYS = 21

export type Does = 'draws' | 'looks' | 'jumps' | 'spins'
export type Place = Point & { turn: number; does: Does }

/** Away from what you do things with, so that it takes no key from you. */
export const PLACES: ReadonlyArray<Place> = [
  { x: -1.7, z: -0.7, turn: 0.5, does: 'draws' },
  // The fridge might have changed since the last time.
  { x: 1.3, z: -1.7, turn: Math.PI, does: 'looks' },
  { x: 3, z: 0.6, turn: 0.4, does: 'spins' },
  { x: 5.2, z: 0.8, turn: Math.PI / 2, does: 'looks' },
  { x: -3.1, z: 0.9, turn: 0.9, does: 'jumps' },
  { x: -0.4, z: 3.6, turn: 0.6, does: 'draws' },
]
/** Its back to the room. */
export const SULKS_AT: Place = {
  x: -5.2,
  z: -2.2,
  turn: -2.5,
  does: 'looks',
}
const ORDER = [0, 2, 1, 3, 5, 4, 0, 1, 5, 2, 4, 3]

/** By the clock and not at random, so both players see it in the same place. */
export const placeAt = (seconds: number): Place =>
  PLACES[ORDER[Math.floor(seconds / STAYS) % ORDER.length]]

export type Walk = Point & {
  turn: number
  way: Array<Point>
  goal: Place
  walking: boolean
}
export const arrivedAt = (goal: Place): Walk => ({
  x: goal.x,
  z: goal.z,
  turn: goal.turn,
  way: [],
  goal,
  walking: false,
})

/** Goes on towards a place, round the furniture. */
export function walkOn(
  walk: Walk,
  goal: Place,
  seconds: number,
  floor: Pick<Level, 'bounds' | 'blocks'>,
): void {
  if (goal !== walk.goal) {
    const start = nearestFree(floor, walk, RADIUS)
    const end = nearestFree(floor, goal, RADIUS)
    walk.goal = goal
    walk.way = [start, ...(findPath(floor, start, end, RADIUS) ?? [end])]
  }
  const before = { x: walk.x, z: walk.z }
  let left = SPEED * seconds
  while (left > 0 && walk.way.length > 0) {
    const [next] = walk.way
    const away = Math.hypot(next.x - walk.x, next.z - walk.z)
    const share = away > left ? left / away : 1
    walk.x += (next.x - walk.x) * share
    walk.z += (next.z - walk.z) * share
    left -= away
    if (share === 1) walk.way.shift()
  }
  const [dx, dz] = [walk.x - before.x, walk.z - before.z]
  walk.walking = Math.hypot(dx, dz) > 0.0001
  walk.turn = walk.walking ? Math.atan2(dx, dz) : goal.turn
}

/** Where the child is on this screen. Changes every frame, so not state. */
export const childSpot = { x: PLACES[0].x, z: PLACES[0].z }
