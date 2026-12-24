import { chance } from './town.ts'

/** Something solid that stands at an angle, with half its width and length. */
export type Obstacle = {
  x: number
  z: number
  turn: number
  wide: number
  long: number
}

/** Half a car, without its mirrors. */
export const HALF_CAR = { wide: 0.89, long: 2.12 }

/** The cars that are parked in town, and how large each of them is. */
export function parked(cars: ReadonlyArray<number>) {
  return Array.from({ length: cars.length / 3 }, (_, index) => {
    const x = cars[index * 3] / 10
    const z = cars[index * 3 + 1] / 10
    const size = 0.96 + chance(x, z) * 0.1
    return {
      x,
      z,
      turn: -cars[index * 3 + 2] / 100,
      size,
      wide: HALF_CAR.wide * size,
      long: HALF_CAR.long * size,
    }
  })
}

/** Whether something with a `room` around it touches the obstacle. */
export function touches(
  { x, z, turn, wide, long }: Obstacle,
  at: { x: number; z: number },
  room: number,
) {
  const [dx, dz] = [at.x - x, at.z - z]
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const aside = Math.abs(dx * cos - dz * sin) - wide
  const along = Math.abs(dx * sin + dz * cos) - long
  // Round at the corners, so that you slide past them.
  return Math.hypot(Math.max(0, aside), Math.max(0, along)) < room
}

/**
 * Solid things that move about, such as the players' own car. Each is asked
 * where they stand right now.
 */
export const loose = new Set<() => ReadonlyArray<Obstacle>>()

/** Whether something that moves about is in the way. */
export const inLoose = (at: { x: number; z: number }, room: number) =>
  [...loose].some((where) => where().some((thing) => touches(thing, at, room)))
