/**
 * Soltau as open data describes it. x runs east, z runs south, in metres from
 * a point on Marktstraße. The files in `src/assets/soltau` hold decimetres.
 */

import { parkTrees } from '../features/heidepark/layout.ts'
import { KERB, SHORE, gardened } from '../features/tiergarten/places.ts'
import { ANNEXES } from './storefront.ts'

type RawBuilding = [
  outline: Array<number>,
  floors: number,
  height: number,
  roof: number,
  kind: number,
  /** Walls that face a pedestrian street, and walls that face any street. */
  shops?: Array<number>,
  streets?: Array<number>,
]
type Raw = {
  buildings: Array<RawBuilding>
  edging: Array<number>
  water: Array<Array<number>>
  rails: Array<Array<number>>
  props: Record<string, Array<[number, number]>>
  trees: Array<number>
  cars: Array<number>
}

export type Point = readonly [x: number, z: number]
export type Building = {
  ring: Array<Point>
  floors: number
  height: number
  roof: number
  kind: number
  shops: Array<number>
  streets: Array<number>
  centre: Point
  area: number
  /** Only a roof on posts, so you can walk under it. */
  open: boolean
}
export type Town = {
  buildings: Array<Building>
  edging: Array<number>
  water: Array<Array<Point>>
  rails: Array<Array<Point>>
  props: Record<string, Array<Point>>
  trees: Array<number>
  cars: Array<number>
  /** Whose walls are around a point, with what is built on in front of them. */
  inBuilding: (x: number, z: number) => Building | undefined
}

/** The part of town that has street-level detail, as the pictures cover it. */
export const DETAILED_PART = { x: -260, z: 45, span: 820 }

const pairs = (flat: ReadonlyArray<number>) =>
  Array.from({ length: flat.length / 2 }, (_, index): Point => [
    flat[index * 2] / 10,
    flat[index * 2 + 1] / 10,
  ])

export function contains(ring: ReadonlyArray<Point>, x: number, z: number) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]
    const [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside
  }
  return inside
}

/** The box around an outline, as least and most x, then z. */
function extent(ring: ReadonlyArray<Point>) {
  const xs = ring.map(([x]) => x)
  const zs = ring.map(([, z]) => z)
  const box = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...zs),
    Math.max(...zs),
  ]
  const centre: Point = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2]
  return { box, centre }
}

const CELL_M = 16
const cell = (x: number, z: number) =>
  Math.floor(x / CELL_M) * 4096 + Math.floor(z / CELL_M)

function prepare(raw: Raw): Town {
  type Walled = { ring: ReadonlyArray<Point>; building: Building }
  const grid = new Map<number, Array<Walled>>()
  const wallIn = ({ ring, building }: Walled) => {
    const { box } = extent(ring)
    for (let x = Math.floor(box[0] / CELL_M); x <= box[1] / CELL_M; x++)
      for (let z = Math.floor(box[2] / CELL_M); z <= box[3] / CELL_M; z++) {
        const key = x * 4096 + z
        const list = grid.get(key)
        if (list) list.push({ ring, building })
        else grid.set(key, [{ ring, building }])
      }
  }
  const buildings = raw.buildings.map((one): Building => {
    const [outline, floors, height, roof, kind, shops, streets] = one
    const ring = pairs(outline)
    const { centre } = extent(ring)
    const area =
      ring.reduce((sum, [x, z], index) => {
        const [nextX, nextZ] = ring[(index + 1) % ring.length]
        return sum + x * nextZ - nextX * z
      }, 0) / 2
    // Two of the outlines by the station are only roofs over the platforms.
    const open =
      kind === 1 &&
      Math.hypot(centre[0] + 561, centre[1] - 270) < 14 &&
      area < 400
    const building = {
      ring,
      floors,
      height: height / 10,
      roof,
      kind,
      shops: shops ?? [],
      streets: streets ?? [],
      centre,
      area,
      open,
    }
    if (!open) wallIn({ ring, building })
    return building
  })
  for (const ring of ANNEXES) {
    const [x, z] = ring[0]
    const building = buildings.find((one) => contains(one.ring, x, z))
    if (building) wallIn({ ring, building })
  }
  return {
    buildings,
    edging: [...raw.edging.map((value) => value / 10), ...KERB],
    water: [...raw.water.map(pairs), SHORE],
    rails: raw.rails.map(pairs),
    props: Object.fromEntries(
      Object.entries(raw.props).map(([name, spots]) => [
        name,
        spots.map(([x, z]): Point => [x / 10, z / 10]),
      ]),
    ),
    trees: [...gardened(raw.trees), ...parkTrees()],
    cars: raw.cars,
    inBuilding: (x, z) =>
      grid.get(cell(x, z))?.find(({ ring }) => contains(ring, x, z))?.building,
  }
}

// Not with `asset`, which the tests of this file cannot run.
const TOWN_FILE = new URL('../../assets/soltau/town.json', import.meta.url).href
let loading: Promise<Town> | undefined
/** Loaded once, the first time somebody goes out. */
export const loadTown = () =>
  (loading ??= fetch(TOWN_FILE)
    .then((response) => {
      if (!response.ok) throw new Error('The town did not load.')
      return response.json() as Promise<Raw>
    })
    .then(prepare)
    .catch((error: unknown) => {
      loading = undefined
      throw error
    }))

/** The same "random" number for the same place, so both players see one town. */
export function chance(x: number, z: number, salt = 0) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453
  return value - Math.floor(value)
}

const made = new WeakMap<Town, Map<string, unknown>>()
/**
 * Builds a part of the town once and keeps it. `useMemo` would start over each
 * time a picture next to it is still loading, and again on every walk outside.
 */
export function once<T>(town: Town, name: string, make: () => T): T {
  const parts = made.get(town) ?? new Map<string, unknown>()
  made.set(town, parts)
  if (!parts.has(name)) parts.set(name, make())
  return parts.get(name) as T
}
