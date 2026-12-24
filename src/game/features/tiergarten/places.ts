import { APART, BENCHES } from '../../../../convex/lib/tiergarten.ts'
import type { PenId } from '../../../../convex/lib/tiergarten.ts'
import type { Block } from '../../world/levels'
import type { Seat } from '../../world/seats'

/** The Tiergarten stands in the grove between the toy museum and the old town. */

type At = { x: number; z: number }
export type Pen = {
  id: PenId
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  /** Where its sign stands on the fence, and the way the sign faces. */
  sign: At & { turn: number }
}

export const AREA = { minX: -193, maxX: -131, minZ: -108, maxZ: -42 }
export const CENTRE = { x: -163, z: -75 }

const NORTH = Math.PI
const EAST = Math.PI / 2
export const PENS: ReadonlyArray<Pen> = [
  {
    id: 'deer',
    minX: -184,
    maxX: -144,
    minZ: -105,
    maxZ: -90.4,
    sign: { x: -163.5, z: -90.2, turn: 0 },
  },
  {
    id: 'bear',
    minX: -190,
    maxX: -179.6,
    minZ: -87.5,
    maxZ: -62.5,
    sign: { x: -179.4, z: -70.6, turn: EAST },
  },
  {
    id: 'boar',
    minX: -184,
    maxX: -165,
    minZ: -60,
    maxZ: -45,
    sign: { x: -170.2, z: -60.2, turn: NORTH },
  },
  {
    id: 'alpaca',
    minX: -163,
    maxX: -142,
    minZ: -60,
    maxZ: -45,
    sign: { x: -149.6, z: -60.2, turn: NORTH },
  },
  {
    id: 'meerkat',
    minX: -147,
    maxX: -139.4,
    minZ: -85.6,
    maxZ: -79.4,
    sign: { x: -140.6, z: -79.2, turn: 0 },
  },
  {
    id: 'owl',
    minX: -146.2,
    maxX: -141,
    minZ: -70.2,
    maxZ: -66.4,
    sign: { x: -141.6, z: -70.4, turn: NORTH },
  },
]
export const penOf = (id: PenId) => PENS.find((pen) => pen.id === id)!

export const GATE = { x: -137.6, z: -75, half: 1.9 }
/** Just inside the pavement, with the gate ahead. */
export const ARRIVAL = { x: -133.6, z: -75, turn: -EAST }

export const POND = { ...CENTRE, rx: 8, rz: 6 }
/** Where the otters live. */
export const ISLAND = { ...CENTRE, rx: 2.9, rz: 1.9, high: 0.42 }
/** The path runs around the pond, this far from the middle of it. */
export const RING = { ...CENTRE, rx: 11.6, rz: 9.6 }
export const PATH_HALF = 1.3
export const LAMPS: ReadonlyArray<At> = [
  { x: -139.4, z: -72.9 },
  { x: -150.4, z: -72.9 },
  { x: -172.6, z: -84.6 },
  { x: -172.6, z: -65.4 },
]
/** The hill the meerkats keep watch from. */
export const HILL = { x: -143.2, z: -83, r: 2.1, high: 0.62 }
/** The branch in the aviary. */
export const PERCH = { x: -143.6, z: -68.4, y: 1.35 }
/** Roofs to stand under, with posts at their corners. */
export const SHELTERS = [
  { x: -180, z: -101.8, w: 4.4, d: 3 },
  { x: -145.2, z: -47.6, w: 3.8, d: 3 },
] as const
/** Big stones for the bear to sit between, with their size. */
export const BOULDERS: ReadonlyArray<At & { size: number }> = [
  { x: -187.6, z: -79.4, size: 1.5 },
  { x: -188.4, z: -76.6, size: 1.1 },
  { x: -187.2, z: -70.2, size: 1.25 },
  { x: -181.6, z: -66, size: 0.7 },
  { x: -186.4, z: -81.8, size: 0.7 },
]

const dome =
  ({ x, z, high }: At & { high: number }, rx: number, rz: number) =>
  (at: At) => {
    const away = ((at.x - x) / rx) ** 2 + ((at.z - z) / rz) ** 2
    return away >= 1 ? 0 : high * (1 - away ** 2)
  }
export const hillAt = dome(HILL, HILL.r, HILL.r)
export const islandAt = dome(ISLAND, ISLAND.rx, ISLAND.rz)

/** An oval that nobody drew with a compass. */
export const oval = (
  { x, z, rx, rz }: At & { rx: number; rz: number },
  count: number,
  uneven = 0,
): Array<readonly [number, number]> =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    const wave =
      1 + uneven * (Math.sin(angle * 3 + 1) + 0.6 * Math.sin(angle * 5))
    return [
      Math.round((x + Math.cos(angle) * rx * wave) * 100) / 100,
      Math.round((z + Math.sin(angle) * rz * wave) * 100) / 100,
    ] as const
  })
export const SHORE = oval(POND, 44, 0.025)
/** The same line for the stones around the water, from corner to corner. */
export const KERB = SHORE.flatMap(([x, z], index) => {
  const [nextX, nextZ] = SHORE[(index + 1) % SHORE.length]
  return [x, z, nextX, nextZ]
})

const BENCH = { wide: 1.76, deep: 0.6 }
const FENCE = 0.2

const edges = ({ minX, maxX, minZ, maxZ }: Pen): Array<Block> => [
  { x: (minX + maxX) / 2, z: minZ, w: maxX - minX, d: FENCE },
  { x: (minX + maxX) / 2, z: maxZ, w: maxX - minX, d: FENCE },
  { x: minX, z: (minZ + maxZ) / 2, w: FENCE, d: maxZ - minZ },
  { x: maxX, z: (minZ + maxZ) / 2, w: FENCE, d: maxZ - minZ },
]
/** Low rails on both sides of the gate. */
export const GATE_RAILS = [-1, 1].map((side) => ({
  x: GATE.x,
  z: GATE.z + side * (GATE.half + 4),
  w: FENCE,
  d: 8,
}))
const isSideways = (turn: number) => Math.abs(Math.sin(turn)) > 0.5
export const BLOCKS: ReadonlyArray<Block> = [
  ...PENS.flatMap((pen) =>
    pen.id === 'owl'
      ? [
          {
            x: (pen.minX + pen.maxX) / 2,
            z: (pen.minZ + pen.maxZ) / 2,
            w: pen.maxX - pen.minX,
            d: pen.maxZ - pen.minZ,
            tall: true as const,
          },
        ]
      : edges(pen),
  ),
  ...GATE_RAILS,
  ...BENCHES.map(({ x, z, turn }) =>
    isSideways(turn)
      ? { x, z, w: BENCH.deep, d: BENCH.wide }
      : { x, z, w: BENCH.wide, d: BENCH.deep },
  ),
  ...LAMPS.map((at) => ({ ...at, w: 0.2, d: 0.2 })),
]

/** Each bench is a group of its own, so you sit where you stand. */
export const groupOf = (benchId: string) => `tiergarten-${benchId}`
export const SEATS: ReadonlyArray<Seat> = BENCHES.flatMap((bench) => {
  const [ahead, aside] = [
    { x: Math.sin(bench.turn), z: Math.cos(bench.turn) },
    { x: Math.cos(bench.turn), z: -Math.sin(bench.turn) },
  ]
  return [-APART, APART].map((side, index): Seat => {
    const at = (forward: number) => ({
      x: bench.x + aside.x * side + ahead.x * forward,
      z: bench.z + aside.z * side + ahead.z * forward,
    })
    return {
      id: `${groupOf(bench.id)}-${index}`,
      place: 'town',
      group: groupOf(bench.id),
      pose: 'sit',
      ...at(0.1),
      turn: bench.turn,
      y: 0,
      leave: [at(0.85), at(-0.85)],
    }
  })
})

/** How far a point is from the nearest path, or below 0 on one. */
export function offPath(x: number, z: number) {
  const way = Math.atan2((z - RING.z) / RING.rz, (x - RING.x) / RING.rx)
  const ring = Math.hypot(
    x - RING.x - Math.cos(way) * RING.rx,
    z - RING.z - Math.sin(way) * RING.rz,
  )
  const [from, to] = [RING.x + RING.rx, AREA.maxX]
  const toGate = Math.hypot(x - Math.min(to, Math.max(from, x)), z - GATE.z)
  return Math.min(ring, toGate) - PATH_HALF
}

/** Trees keep this far from anything that was built. */
const TREE_CLEARANCE_M = 1.1
const inside = (
  { x, z, w, d }: { x: number; z: number; w: number; d: number },
  at: At,
  room: number,
) => Math.abs(at.x - x) < w / 2 + room && Math.abs(at.z - z) < d / 2 + room

/** From a bench, or from behind it, nothing hides the animals. */
const isInView = (at: At) =>
  BENCHES.some((bench) => {
    const [x, z] = [at.x - bench.x, at.z - bench.z]
    const ahead = x * Math.sin(bench.turn) + z * Math.cos(bench.turn)
    const aside = x * Math.cos(bench.turn) - z * Math.sin(bench.turn)
    return ahead > -5.6 && ahead < 7 && Math.abs(aside) < 3.2
  })

const isTaken = (at: At) =>
  isInView(at) ||
  offPath(at.x, at.z) < TREE_CLEARANCE_M ||
  ((at.x - POND.x) / (POND.rx + 1.5)) ** 2 +
    ((at.z - POND.z) / (POND.rz + 1.5)) ** 2 <
    1 ||
  [...BLOCKS, ...SHELTERS].some((block) =>
    inside(block, at, TREE_CLEARANCE_M),
  ) ||
  [penOf('meerkat'), penOf('owl')].some(
    ({ minX, maxX, minZ, maxZ }) =>
      at.x > minX - TREE_CLEARANCE_M &&
      at.x < maxX + TREE_CLEARANCE_M &&
      at.z > minZ - TREE_CLEARANCE_M &&
      at.z < maxZ + TREE_CLEARANCE_M,
  ) ||
  BOULDERS.some(({ x, z, size }) => Math.hypot(x - at.x, z - at.z) < size + 1)

/** Four numbers a tree, as in town.json: x and z in decimetres, size and kind. */
const LEAFY = 0
/**
 * The grove without the trees that stood in the way. Those that are left get a
 * trunk to walk around, because here people come close to all of them.
 */
export function gardened(trees: ReadonlyArray<number>): Array<number> {
  const kept: Array<number> = []
  for (let i = 0; i < trees.length; i += 4) {
    const [x, z, size, kind] = trees.slice(i, i + 4)
    const at = { x: x / 10, z: z / 10 }
    const here =
      at.x > AREA.minX &&
      at.x < AREA.maxX &&
      at.z > AREA.minZ &&
      at.z < AREA.maxZ
    if (!here) kept.push(x, z, size, kind)
    else if (!isTaken(at)) kept.push(x, z, size, LEAFY)
  }
  return kept
}
