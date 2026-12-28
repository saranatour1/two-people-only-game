import { chance } from './town.ts'

export type Obstacle = {
  x: number
  z: number
  turn: number
  wide: number
  long: number
}

export const HALF_CAR = { wide: 0.89, long: 2.12 }
export const HALF_TABLE = { wide: 0.36, long: 0.86 }
export const HALF_BENCH = { wide: 0.58, long: 0.25 }
export const HALF_PLANTER = { wide: 0.46, long: 0.21 }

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

export function touches(
  { x, z, turn, wide, long }: Obstacle,
  at: { x: number; z: number },
  room: number,
) {
  const [dx, dz] = [at.x - x, at.z - z]
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const aside = Math.abs(dx * cos - dz * sin) - wide
  const along = Math.abs(dx * sin + dz * cos) - long
  return Math.hypot(Math.max(0, aside), Math.max(0, along)) < room
}

export const loose = new Set<() => ReadonlyArray<Obstacle>>()

export const inLoose = (at: { x: number; z: number }, room: number) =>
  [...loose].some((where) => where().some((thing) => touches(thing, at, room)))
