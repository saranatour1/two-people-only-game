import { walker } from '../world/walker'
import type { Point, Town } from './town'
import { inPark, isWet } from '../features/heidepark/layout'
import { isWithin } from './places'
import { inLoose, parked, touches } from './obstacles'
import type { Obstacle } from './obstacles'
import { CANOPY_POSTS, LAMP_POSTS, STORE_FRONT } from './storefront'
import { PLANTERS, CAFE_TABLES, away, trainStop } from './streetlife'

const PERSON_RADIUS_M = 0.3
const AROUND_PERSON = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => {
  const angle = (step / 8) * Math.PI * 2
  return [
    Math.cos(angle) * PERSON_RADIUS_M,
    Math.sin(angle) * PERSON_RADIUS_M,
  ] as const
})

/** Half the size of what stands around in town. */
const HALF_TABLE = { wide: 0.36, long: 0.86 }
const HALF_BENCH = { wide: 0.58, long: 0.25 }
const HALF_PLANTER = { wide: 0.46, long: 0.21 }
/** The benches behind glass at the station, and the posts of its signs. */
const SHELTERS: ReadonlyArray<Obstacle> = [
  [-577.3, 255.3],
  [-563.8, 258.9],
].map(([x, z]) => ({ x, z, turn: -0.26, wide: 2.4, long: 0.3 }))
const SIGN_POSTS = [
  [-602.3, 251.8],
  [-600.3, 252.3],
  [-572.3, 259.8],
  [-570.4, 260.3],
] as const

/** Says where nobody can walk: houses, water, trunks, cars and furniture. */
export function ways(
  town: Town,
  trunks: ReadonlyArray<readonly [number, number, number]>,
) {
  const posts = new Map<number, Array<readonly [number, number, number]>>()
  const key = (x: number, z: number) =>
    Math.floor(x / 4) * 8192 + Math.floor(z / 4)
  const post = (x: number, z: number, radius: number) => {
    const list = posts.get(key(x, z))
    if (list) list.push([x, z, radius])
    else posts.set(key(x, z), [[x, z, radius]])
  }
  trunks.forEach(([x, z]) => post(x, z, 0.3))
  town.props.street_lamp?.forEach(([x, z]) => post(x, z, 0.15))
  town.props.waste_basket?.forEach(([x, z]) => post(x, z, 0.2))
  SIGN_POSTS.forEach(([x, z]) => post(x, z, 0.05))
  for (const u of [CANOPY_POSTS.from, CANOPY_POSTS.to])
    post(...STORE_FRONT.at(u, CANOPY_POSTS.out), 0.2)
  LAMP_POSTS.forEach(([u, v]) => post(...STORE_FRONT.at(u, v), 0.08))

  const things = new Map<number, Array<Obstacle>>()
  for (const thing of [
    ...parked(town.cars),
    ...SHELTERS,
    ...CAFE_TABLES.map(([x, z, turn]) => ({ x, z, turn, ...HALF_TABLE })),
    ...PLANTERS.map(([x, z, turn]) => ({ x, z, turn, ...HALF_PLANTER })),
    ...(town.props.bench ?? []).map(([x, z]) => ({
      x,
      z,
      turn: away(town, [x, z]),
      ...HALF_BENCH,
    })),
  ]) {
    const at = key(thing.x, thing.z)
    things.set(at, [...(things.get(at) ?? []), thing])
  }

  // The stone edges of the river stop at every bridge, so they are enough.
  const walls = new Map<
    number,
    Array<readonly [number, number, number, number]>
  >()
  for (let i = 0; i < town.edging.length; i += 4) {
    const [ax, az, bx, bz] = town.edging.slice(i, i + 4)
    const at = key((ax + bx) / 2, (az + bz) / 2)
    const list = walls.get(at)
    if (list) list.push([ax, az, bx, bz])
    else walls.set(at, [[ax, az, bx, bz]])
  }
  const train = trainStop(town)
  const [cos, sin] = [Math.cos(train.turn), Math.sin(train.turn)]
  const inTrain = (x: number, z: number) => {
    const [dx, dz] = [x - train.x, z - train.z]
    return (
      Math.abs(dx * cos - dz * sin) < 29.5 &&
      Math.abs(dx * sin + dz * cos) < 1.8
    )
  }
  const around = <T>(grid: Map<number, Array<T>>, x: number, z: number) => {
    const found: Array<T> = []
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        found.push(...(grid.get(key(x + i * 4, z + j * 4)) ?? []))
    return found
  }
  return (x: number, z: number) => {
    if (!isWithin(x, z)) return true
    if (inPark({ x, z }) && isWet({ x, z }, PERSON_RADIUS_M)) return true
    if (
      AROUND_PERSON.some(([dx, dz]) => town.inBuilding(x + dx, z + dz)) ||
      inTrain(x, z)
    )
      return true
    if (
      around(posts, x, z).some(
        ([px, pz, r]) => Math.hypot(px - x, pz - z) < r + PERSON_RADIUS_M,
      )
    )
      return true
    if (
      around(things, x, z).some((thing) =>
        touches(thing, { x, z }, PERSON_RADIUS_M),
      )
    )
      return true
    // One that came to stand on top of you lets you out again.
    if (inLoose({ x, z }, PERSON_RADIUS_M) && !inLoose(walker, PERSON_RADIUS_M))
      return true
    return around(walls, x, z).some(([ax, az, bx, bz]) => {
      const dx = bx - ax
      const dz = bz - az
      const t = Math.min(
        1,
        Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
      )
      return Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.45
    })
  }
}

/** The first free place at or near a point. */
export function freeSpot(
  blocked: (x: number, z: number) => boolean,
  [x, z]: Point,
): Point {
  for (let radius = 0; radius < 12; radius += 0.5)
    for (let step = 0; step < 12; step++) {
      const angle = (step / 12) * Math.PI * 2
      const spot: Point = [
        x + Math.cos(angle) * radius,
        z + Math.sin(angle) * radius,
      ]
      if (!blocked(...spot)) return spot
    }
  return [x, z]
}
