import { touches } from '../../outdoors/obstacles.ts'
import type { Obstacle } from '../../outdoors/obstacles.ts'
import { kalmarTrack } from './coasters.ts'
import type { Course } from './course.ts'
import {
  BLOCKS,
  BOARD,
  CENTRES,
  FENCES,
  FOUNTAINS,
  FURNITURE,
  GATE,
  LAMPS,
  MIDDLE,
  NACHTFLUG_WOODS,
  NACHTFLUG_YARD,
  PARK,
  PLATFORMS,
  STALL,
  STALLS,
  STATION,
  SQUARES,
  STATION_POSTS,
  TRACKS,
} from './layout.ts'

type At = { x: number; z: number }
export type Line = ReadonlyArray<readonly [x: number, z: number]>
type Post = At & { r: number }

const FULL = Math.PI * 2
const near = <T extends At>(at: T): T => ({
  ...at,
  x: at.x - MIDDLE.x,
  z: at.z - MIDDLE.z,
})

function ringed(
  at: At,
  r: number,
  count: number,
  opens: { towards: number; half: number },
): Line {
  const { x, z } = near(at)
  return Array.from(
    { length: count },
    (_, i) => opens.towards + ((i + 0.5) / count) * FULL,
  )
    .filter((angle) => {
      const past = angle - opens.towards
      return Math.min(past, FULL - past) > opens.half
    })
    .map((angle) => [x + Math.sin(angle) * r, z + Math.cos(angle) * r] as const)
}
const from = (at: At, line: Line): Line => {
  const { x, z } = near(at)
  return line.map(([px, pz]) => [x + px, z + pz] as const)
}

export const PLINTHS = {
  freifall: { ...CENTRES.freifall, r: 3.05, high: 0.42 },
  kettenflieger: { ...CENTRES.kettenflieger, r: 6.2, high: 0.42 },
  karussell: { ...CENTRES.karussell, r: 5.2, high: 0.3 },
} as const
export const YARDS = {
  riesenrad: { wide: 8.4, deep: 3.9, deck: 4.4, deckWide: 5, opens: 1.8 },
  windjammer: { wide: 5.6, front: -8.6, rope: -6.3, back: 6.6, opens: 1.9 },
} as const

const riesenrad = () => {
  const { wide, deep, deck, deckWide, opens } = YARDS.riesenrad
  const front = -deep - deck
  return [
    [
      [-wide, -deep],
      [wide, -deep],
      [wide, deep],
      [-wide, deep],
      [-wide, -deep],
    ],
    [
      [-opens, front],
      [-deckWide, front],
      [-deckWide, -deep],
    ],
    [
      [opens, front],
      [deckWide, front],
      [deckWide, -deep],
    ],
  ] satisfies Array<Line>
}
const windjammer = () => {
  const { wide, front, rope, back, opens } = YARDS.windjammer
  return [
    [
      [-opens, front],
      [-wide, front],
      [-wide, back],
      [wide, back],
      [wide, front],
      [opens, front],
    ],
    [
      [-wide, rope],
      [wide, rope],
    ],
  ] satisfies Array<Line>
}

const { kalmar, nachtflug } = PLATFORMS
export const RAILINGS = {
  freifall: [ringed(CENTRES.freifall, 5.8, 20, { towards: 0, half: 0.3 })],
  kettenflieger: [
    ringed(CENTRES.kettenflieger, 8.4, 28, { towards: Math.PI, half: 0.24 }),
  ],
  karussell: [
    ringed(CENTRES.karussell, 7.4, 24, { towards: Math.PI / 2, half: 0.2 }),
  ],
  riesenrad: riesenrad().map((line) => from(CENTRES.riesenrad, line)),
  windjammer: windjammer().map((line) => from(CENTRES.windjammer, line)),
  kalmar: [
    from(kalmar, [
      [-9, 2.5],
      [-6.6, 2.5],
    ]),
    from(kalmar, [
      [-2.6, 2.5],
      [9, 2.5],
      [9, -2.1],
    ]),
  ],
} satisfies Record<string, ReadonlyArray<Line>>

const EDGE_IN_M = 0.6
const woods = near(NACHTFLUG_WOODS)
const [woodsWest, woodsEast] = [woods.x - woods.w / 2, woods.x + woods.w / 2]
const [woodsNorth, woodsSouth] = [woods.z - woods.d / 2, woods.z + woods.d / 2]
const yard = near(NACHTFLUG_YARD)
const [yardWest, yardSouth] = [yard.x - yard.w / 2, yard.z + yard.d / 2]
export const TOWERS = (() => {
  const { x, z, w, d } = near(nachtflug)
  const [west, east] = [x - w / 2 - 1.6, x + w / 2 + 1.6]
  return [
    { x: west, z: z + d / 2 + 0.2, r: 1.9, high: 7.4 },
    { x: east, z: z + d / 2 + 0.2, r: 1.9, high: 6.2 },
    { x: west, z: z - d / 2 - 6, r: 1.6, high: 9.6 },
    { x: east, z: z - d / 2 - 6, r: 1.6, high: 8.2 },
  ]
})()
export const WOODEN_RAILS: ReadonlyArray<Line> = (() => {
  const [west, east] = [
    PARK.minX - MIDDLE.x + EDGE_IN_M,
    PARK.maxX - MIDDLE.x - EDGE_IN_M,
  ]
  const [north, south] = [
    PARK.minZ - MIDDLE.z + EDGE_IN_M,
    PARK.maxZ - MIDDLE.z - EDGE_IN_M,
  ]
  const { minX, maxX, minZ, maxZ } = TRACKS
  const edge = minX - MIDDLE.x
  const [far, top, bottom] = [maxX - MIDDLE.x, minZ - MIDDLE.z, maxZ - MIDDLE.z]
  const station = near(STATION)
  return [
    [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
      [west, north],
    ],
    [
      [edge, station.z - station.d / 2],
      [edge, top],
      [far, top],
      [far, bottom],
      [edge, bottom],
      [edge, station.z + station.d / 2],
    ],
    [
      [TOWERS[0].x, woodsSouth],
      [woodsWest, woodsSouth],
      [woodsWest, woodsNorth],
      [woodsEast, woodsNorth],
      [woodsEast, yardSouth],
      [yardWest, yardSouth],
      [yardWest, woodsSouth],
      [TOWERS[1].x, woodsSouth],
    ],
  ]
})()

export const FLAGPOLES: ReadonlyArray<At> = Array.from(
  { length: 8 },
  (_, i) => ({
    x: GATE.x - MIDDLE.x - 5 - Math.floor(i / 2) * 5,
    z: GATE.z - MIDDLE.z + (i % 2 ? 1 : -1) * 13,
  }),
)
export const BUNTING_POLES = (() => {
  const { x, z } = near(GATE)
  const [, plaza] = FOUNTAINS.map(near)
  const square = near(SQUARES[2])
  return {
    entry: (
      [
        [7.4, -6.4],
        [7.4, 6.4],
        [13.4, -10.6],
        [13.4, 10.6],
        [25.4, -10.6],
        [25.4, 10.6],
      ] as const
    ).map(([dx, dz]) => ({ x: x + dx, z: z + dz })),
    plaza: Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * FULL + 0.3
      return {
        x: square.x + Math.sin(angle) * 11.6,
        z: square.z + Math.cos(angle) * 11.6,
      }
    }),
    high: plaza,
  }
})()
export const BALLOONS: ReadonlyArray<At> = [
  { x: -194.4, z: 54.6 },
  { x: -36.2, z: 4 },
  { x: 58.6, z: -57.2 },
  { x: 152, z: 7 },
]

export type RideSign = At & {
  ride: string
  y: number
  turn: number
  wide: number
  posts?: true
}
const EAST = Math.PI / 2
const sign = (
  ride: string,
  at: At,
  [dx, y, dz]: readonly [number, number, number],
  wide: number,
  turn = 0,
): RideSign => {
  const { x, z } = near(at)
  return { ride, x: x + dx, y, z: z + dz, turn, wide }
}
const { heidebahnWest, heidebahnEast, wildwasser } = PLATFORMS
const { riesenrad: wheel, windjammer: ship } = YARDS
export const RIDE_SIGNS: ReadonlyArray<RideSign> = [
  sign('Kalmar', kalmar, [0, 3.7, 2.6], 5),
  sign('Nachtflug', nachtflug, [0, 4, 2.4], 5),
  sign('Wildwasser', wildwasser, [0, 2.7, 2.7], 3),
  ...[
    sign('Freifall', CENTRES.freifall, [0, 3, 6.3], 4),
    sign(
      'Riesenrad',
      CENTRES.riesenrad,
      [0, 3, -wheel.deep - wheel.deck - 0.4],
      4,
    ),
    sign('Kettenflieger', CENTRES.kettenflieger, [0, 3, -8.9], 4),
    sign('Windjammer', CENTRES.windjammer, [0, 3, ship.front - 0.4], 4),
    sign('Karussell', CENTRES.karussell, [7.8, 3, 0], 3.8, EAST),
    sign('Heidebahn', heidebahnWest, [2.4, 2.8, -8], 2.6, EAST),
    sign('Heidebahn', heidebahnEast, [2.4, 2.8, 8.6], 2.6, EAST),
  ].map((one) => ({ ...one, posts: true as const })),
]
export const signPosts = ({ x, z, turn, wide }: RideSign): Array<At> =>
  [-1, 1].map((side) => ({
    x: x + Math.cos(turn) * side * (wide / 2 + 0.1),
    z: z - Math.sin(turn) * side * (wide / 2 + 0.1),
  }))

export const RUINS = ringed(CENTRES.kettenflieger, 9.6, 9, {
  towards: Math.PI,
  half: 0.5,
}).map(([x, z]) => ({ x, z }))
export const WHEEL_AT = {
  x: near(wildwasser).x - 9.5,
  y: 2.1,
  z: near(wildwasser).z - 4.2,
}

const grown = (at: At, size: { wide: number; long: number }, turn = 0) => ({
  ...at,
  turn,
  ...size,
})
const along = ([ax, az]: Line[number], [bx, bz]: Line[number], thick: number) =>
  grown(
    { x: (ax + bx) / 2, z: (az + bz) / 2 },
    { wide: thick, long: Math.hypot(bx - ax, bz - az) / 2 },
    Math.atan2(bx - ax, bz - az),
  )
const walls = (lines: ReadonlyArray<Line>, thick: number) =>
  lines.flatMap((line) =>
    line.slice(1).map((to, i) => along(line[i], to, thick)),
  )
const box = ({ x, z, w, d }: At & { w: number; d: number }) =>
  grown({ x, z }, { wide: w / 2, long: d / 2 })
const posts = (list: ReadonlyArray<At>, r: number): Array<Post> =>
  list.map(({ x, z }) => ({ x, z, r }))

const LOW_TRACK_M = 1.9
const lowTrack = ({ spots }: Course): Line =>
  spots.filter(({ y }) => y < LOW_TRACK_M).map(({ x, z }) => [x, z] as const)

const FURNITURE_SIZE = {
  bench: { wide: 0.82, long: 0.3 },
  bed: { wide: 1.16, long: 0.46 },
}
const TRUNK = { lamp: 0.14, pole: 0.12, sign: 0.13, bin: 0.28, balloons: 0.3 }

function boxes(): Array<Obstacle> {
  const { riesenrad: wheelYard, windjammer: shipYard } = YARDS
  const [wheelAt, shipAt] = [near(CENTRES.riesenrad), near(CENTRES.windjammer)]
  const { x, z, w, d } = near(nachtflug)
  const { rope, back, wide } = shipYard
  return [
    ...walls(Object.values(RAILINGS).flat(), 0.05),
    ...walls(WOODEN_RAILS, 0.07),
    ...walls(
      FENCES.map(([a, b]) => [
        [GATE.x - MIDDLE.x, a - MIDDLE.z],
        [GATE.x - MIDDLE.x, b - MIDDLE.z],
      ]),
      0.2,
    ),
    box({ ...wheelAt, w: wheelYard.wide * 2, d: wheelYard.deep * 2 }),
    box({
      x: shipAt.x,
      z: shipAt.z + (rope + back) / 2,
      w: wide * 2,
      d: back - rope,
    }),
    ...[
      NACHTFLUG_WOODS,
      NACHTFLUG_YARD,
      {
        x: (TRACKS.minX + TRACKS.maxX) / 2,
        z: (TRACKS.minZ + TRACKS.maxZ) / 2,
        w: TRACKS.maxX - TRACKS.minX,
        d: TRACKS.maxZ - TRACKS.minZ,
      },
      ...BLOCKS,
    ].map((one) => box(near(one))),
    ...walls([lowTrack(kalmarTrack())], 0.95)
      .filter(({ long }) => long < 2)
      .map((one) => ({ ...one, long: one.long + 0.3 })),
    ...FURNITURE.map(near).flatMap(({ kind, turn, ...at }) =>
      kind === 'bin'
        ? []
        : [grown({ x: at.x, z: at.z }, FURNITURE_SIZE[kind], turn)],
    ),
    grown(near(BOARD), { wide: 1.6, long: 0.14 }, BOARD.turn),
    grown({ x: WHEEL_AT.x, z: WHEEL_AT.z }, { wide: 2.05, long: 0.65 }),
    grown({ x: WHEEL_AT.x, z: WHEEL_AT.z }, { wide: 0.35, long: 1.15 }),
    ...[x - w / 2 - 0.5, x - 4, x + 4, x + w / 2 + 0.5].map((px) =>
      grown({ x: px, z: z + d / 2 - 0.3 }, { wide: 0.35, long: 0.35 }),
    ),
    ...[near(kalmar)].flatMap((at) =>
      [-8.6, -3, 3, 8.6].map((dx) =>
        grown({ x: at.x + dx, z: at.z + 2.1 }, { wide: 0.3, long: 0.3 }),
      ),
    ),
    ...[heidebahnWest, heidebahnEast]
      .map(near)
      .flatMap((halt) =>
        [-3, 3].map((dz) =>
          grown(
            { x: halt.x + 1, z: halt.z + dz },
            FURNITURE_SIZE.bench,
            -Math.PI / 2,
          ),
        ),
      ),
  ]
}

function rounds(): Array<Post> {
  const dock = near(wildwasser)
  const corners = [-1, 1].flatMap((a) =>
    [-1, 1].map((b) => ({
      x: dock.x + a * (dock.w / 2 - 0.2),
      z: dock.z + b * (dock.d / 2 - 0.2),
    })),
  )
  const halts = [heidebahnWest, heidebahnEast]
    .map(near)
    .flatMap(({ x, z, d }) =>
      [-1, 0, 1].map((way) => ({ x: x + 0.5, z: z + way * (d / 2 - 1.6) })),
    )
  const { entry, plaza, high } = BUNTING_POLES
  return [
    ...FOUNTAINS.map(near).map(({ x, z, r }) => ({ x, z, r: r + 0.4 })),
    ...Object.values(PLINTHS)
      .map(near)
      .map(({ x, z, r }) => ({ x, z, r })),
    ...TOWERS.map(({ x, z, r }) => ({ x, z, r: r * 1.06 })),
    ...posts(RUINS, 0.5),
    ...KALMAR_SUPPORTS,
    ROCK,
    ...posts(STALLS.map(near).map(barrelOf), 0.31),
    ...posts(
      [-1, 1].map((side) =>
        near({ x: GATE.x, z: GATE.z + side * (GATE.half - 0.05) }),
      ),
      0.2,
    ),
    ...posts([...FLAGPOLES, ...entry, ...plaza, high, ...halts], TRUNK.pole),
    ...posts(corners, 0.16),
    ...posts(LAMPS.map(near), TRUNK.lamp),
    ...posts(STATION_POSTS.map(near), 0.2),
    ...posts(BALLOONS, TRUNK.balloons),
    ...posts(
      RIDE_SIGNS.filter((one) => one.posts).flatMap(signPosts),
      TRUNK.sign,
    ),
    ...posts(
      FURNITURE.filter(({ kind }) => kind === 'bin').map(near),
      TRUNK.bin,
    ),
  ]
}

const KALMAR_SUPPORTS: ReadonlyArray<Post> = [
  { x: 100.5, z: 8.1, r: 0.5 },
  { x: 109, z: 9.1, r: 0.5 },
  { x: 119.5, z: 4, r: 0.75 },
  { x: 119.5, z: 9.7, r: 0.55 },
  { x: 130.1, z: -0.3, r: 0.75 },
  { x: 134.8, z: 2.8, r: 0.55 },
]
const ROCK: Post = { x: 17, z: -1.8, r: 1 }
export const barrelOf = ({ x, z, turn }: At & { turn: number }): At => {
  const [aside, ahead] = [STALL.w / 2 + 0.55, STALL.d / 2 - 0.2]
  return {
    x: x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
    z: z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
  }
}

const CELL_M = 4
const key = (column: number, row: number) => column * 4096 + row
type Cell = { boxes: Array<Obstacle>; rounds: Array<Post> }
let grid: Map<number, Cell> | undefined
function gridded() {
  const cells = new Map<number, Cell>()
  const put = (
    [minX, maxX, minZ, maxZ]: readonly [number, number, number, number],
    add: (cell: Cell) => void,
    isIn: (at: At) => boolean,
  ) => {
    for (let i = Math.floor(minX / CELL_M); i <= Math.floor(maxX / CELL_M); i++)
      for (
        let j = Math.floor(minZ / CELL_M);
        j <= Math.floor(maxZ / CELL_M);
        j++
      ) {
        if (!isIn({ x: (i + 0.5) * CELL_M, z: (j + 0.5) * CELL_M })) continue
        const cell = cells.get(key(i, j)) ?? { boxes: [], rounds: [] }
        cells.set(key(i, j), cell)
        add(cell)
      }
  }
  const room = 1
  for (const one of boxes()) {
    const [s, c] = [Math.abs(Math.sin(one.turn)), Math.abs(Math.cos(one.turn))]
    const [wide, deep] = [
      one.wide * c + one.long * s + room,
      one.wide * s + one.long * c + room,
    ]
    put(
      [one.x - wide, one.x + wide, one.z - deep, one.z + deep],
      (cell) => cell.boxes.push(one),
      (at) => touches(one, at, CELL_M * 0.75 + room),
    )
  }
  for (const one of rounds()) {
    const far = one.r + room
    put(
      [one.x - far, one.x + far, one.z - far, one.z + far],
      (cell) => cell.rounds.push(one),
      () => true,
    )
  }
  return cells
}

export function bumps(at: At, room: number) {
  const here = near(at)
  const cell = (grid ??= gridded()).get(
    key(Math.floor(here.x / CELL_M), Math.floor(here.z / CELL_M)),
  )
  return (
    !!cell &&
    (cell.boxes.some((one) => touches(one, here, room)) ||
      cell.rounds.some(
        ({ x, z, r }) => Math.hypot(here.x - x, here.z - z) < r + room,
      ))
  )
}
