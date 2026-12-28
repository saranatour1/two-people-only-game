import { STAND } from '../../world/stand-size.ts'
import type { Block } from '../../world/levels'
import { WATERS } from '../../../../convex/lib/fishing.ts'
import type { Water } from '../../../../convex/lib/fishing.ts'
import { nachtflugTrack } from './coasters.ts'

type At = { x: number; z: number }
type Point = readonly [x: number, z: number]
type Line = ReadonlyArray<Point>

export const MIDDLE = { x: 2330, z: -4430 }
const WALKS = { minX: -238, maxX: 306, minZ: -186, maxZ: 142 }
export const PARK = {
  minX: MIDDLE.x + WALKS.minX,
  maxX: MIDDLE.x + WALKS.maxX,
  minZ: MIDDLE.z + WALKS.minZ,
  maxZ: MIDDLE.z + WALKS.maxZ,
}
export const inPark = ({ x, z }: At, room = 0) =>
  x > PARK.minX - room &&
  x < PARK.maxX + room &&
  z > PARK.minZ - room &&
  z < PARK.maxZ + room

const MAP = { x: 506, z: 326, metres: 0.4 }
const onMap = ([x, z]: Point): Point => [
  MIDDLE.x + (x - MAP.x) * MAP.metres,
  MIDDLE.z + (z - MAP.z) * MAP.metres,
]

function smooth(points: Line, closed: boolean, steps = 6): Array<Point> {
  const count = points.length
  const at = (index: number) =>
    points[
      closed ? (index + count) % count : Math.min(count - 1, Math.max(0, index))
    ]
  const line: Array<Point> = []
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let step = 0; step < steps; step++) {
      const t = step / steps
      const on = (axis: 0 | 1) =>
        0.5 *
        (2 * b[axis] +
          (c[axis] - a[axis]) * t +
          (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t ** 2 +
          (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3)
      line.push(onMap([on(0), on(1)]))
    }
  }
  if (!closed) line.push(onMap(points[count - 1]))
  return line
}

export const LAKES: ReadonlyArray<Line> = [
  [
    [545, 100],
    [580, 108],
    [597, 135],
    [585, 165],
    [587, 195],
    [610, 208],
    [650, 207],
    [668, 190],
    [672, 160],
    [700, 130],
    [730, 114],
    [790, 114],
    [802, 152],
    [850, 182],
    [873, 205],
    [873, 250],
    [845, 305],
    [790, 335],
    [725, 353],
    [690, 342],
    [640, 332],
    [590, 326],
    [495, 308],
    [480, 270],
    [492, 200],
    [510, 135],
  ],
  [
    [630, 123],
    [672, 112],
    [690, 78],
    [760, 90],
    [800, 82],
    [845, 98],
    [850, 145],
    [836, 138],
    [818, 118],
    [790, 95],
    [715, 91],
    [690, 116],
    [657, 138],
  ],
  [
    [60, 355],
    [75, 326],
    [140, 320],
    [200, 300],
    [255, 262],
    [275, 215],
    [310, 182],
    [343, 187],
    [343, 215],
    [328, 250],
    [280, 295],
    [240, 340],
    [215, 398],
    [165, 426],
    [112, 413],
    [72, 390],
  ],
  [
    [252, 406],
    [266, 406],
    [275, 480],
    [262, 500],
    [245, 528],
    [205, 537],
    [177, 523],
    [177, 487],
    [230, 468],
    [250, 440],
  ],
  [
    [296, 530],
    [320, 511],
    [349, 516],
    [340, 540],
    [312, 551],
  ],
  [
    [462, 468],
    [480, 478],
    [490, 505],
    [500, 540],
    [488, 556],
    [470, 545],
    [460, 515],
  ],
  [
    [532, 503],
    [565, 511],
    [622, 520],
    [628, 532],
    [605, 540],
    [570, 540],
    [545, 530],
  ],
].map((shore) => smooth(shore as unknown as Line, true))

export const ISLAND = smooth(
  [
    [146, 375],
    [170, 348],
    [200, 342],
    [214, 354],
    [204, 380],
    [188, 398],
    [152, 396],
  ],
  true,
)

export const RAPIDS = {
  half: 1.7,
  line: smooth(
    [
      [450, 442],
      [428, 462],
      [420, 505],
      [432, 550],
      [465, 578],
      [505, 580],
      [528, 562],
      [580, 560],
      [650, 556],
      [688, 542],
      [686, 518],
      [610, 498],
      [535, 478],
      [482, 449],
    ],
    true,
  ),
}

export const PATHS: ReadonlyArray<{ half: number; line: Array<Point> }> = (
  [
    [
      3.2,
      [
        [-70, 487],
        [-10, 487],
        [40, 480],
        [76, 462],
        [92, 440],
        [130, 440],
        [185, 446],
        [226, 408],
        [250, 366],
        [300, 325],
        [350, 320],
        [410, 322],
        [440, 312],
      ],
    ],
    [
      3.2,
      [
        [440, 312],
        [480, 330],
        [520, 344],
        [560, 352],
        [600, 372],
        [650, 384],
        [710, 386],
        [775, 364],
        [825, 362],
        [862, 366],
        [905, 362],
      ],
    ],
    [
      2.2,
      [
        [905, 362],
        [893, 320],
        [900, 280],
        [908, 230],
        [893, 185],
        [868, 163],
        [848, 161],
        [822, 151],
        [806, 124],
        [788, 104],
        [724, 102],
        [696, 122],
        [674, 138],
        [652, 150],
      ],
    ],
    [
      2.2,
      [
        [606, 148],
        [612, 126],
        [592, 88],
        [555, 72],
        [520, 90],
        [490, 125],
        [470, 190],
        [457, 250],
        [440, 312],
      ],
    ],
    [
      2.2,
      [
        [76, 462],
        [70, 500],
        [100, 545],
        [165, 582],
        [270, 605],
        [330, 580],
        [372, 556],
        [405, 556],
        [425, 592],
        [480, 604],
        [560, 602],
        [640, 598],
        [700, 560],
        [745, 492],
        [800, 442],
        [862, 366],
      ],
    ],
    [
      2.2,
      [
        [250, 366],
        [300, 412],
        [340, 450],
        [385, 505],
        [405, 556],
      ],
    ],
    [
      2,
      [
        [340, 450],
        [385, 392],
        [425, 350],
        [440, 312],
      ],
    ],
    [
      2.2,
      [
        [440, 312],
        [430, 225],
        [412, 155],
        [388, 90],
        [330, 72],
        [270, 80],
        [240, 130],
        [238, 210],
        [215, 262],
        [160, 298],
        [100, 298],
        [56, 318],
        [42, 370],
        [52, 420],
        [76, 462],
      ],
    ],
    [
      1.8,
      [
        [520, 344],
        [516, 400],
        [560, 436],
        [615, 452],
        [672, 420],
        [710, 386],
      ],
    ],
    [
      1.8,
      [
        [555, 72],
        [564, 60],
        [571, 46],
        [571, 37],
      ],
    ],
    [
      1.8,
      [
        [407, 147],
        [430, 137],
        [456, 133],
        [474, 137],
        [484, 142],
      ],
    ],
    [
      1.8,
      [
        [836, 404],
        [856, 416],
        [874, 422],
        [886, 426],
      ],
    ],
    [
      1.8,
      [
        [78, 516],
        [72, 530],
        [62, 535],
        [52, 536],
      ],
    ],
    [
      1.6,
      [
        [157, 444],
        [157, 460],
      ],
    ],
    [
      1.6,
      [
        [610, 374],
        [610, 392],
      ],
    ],
    [
      1.6,
      [
        [636, 380],
        [636, 355],
      ],
    ],
  ] satisfies Array<[number, Array<Point>]>
).map(([half, line]) => ({ half, line: smooth(line, false) }))

export const SQUARES: ReadonlyArray<At & { r: number }> = [
  { at: [-30, 487], r: 11 },
  { at: [40, 480], r: 9 },
  { at: [440, 312], r: 11 },
  { at: [627, 165], r: 9.5 },
  { at: [905, 364], r: 8 },
  { at: [922, 361], r: 7 },
].map(({ at, r }) => {
  const [x, z] = onMap(at as unknown as Point)
  return { x, z, r }
})

export const RAILWAY = smooth(
  [
    [46, 400],
    [28, 345],
    [70, 280],
    [105, 200],
    [150, 110],
    [225, 52],
    [300, 38],
    [390, 46],
    [460, 58],
    [550, 48],
    [640, 58],
    [720, 58],
    [800, 58],
    [852, 66],
    [880, 105],
    [886, 150],
    [886, 230],
    [876, 300],
    [838, 385],
    [790, 425],
    [740, 465],
    [680, 472],
    [600, 465],
    [540, 440],
    [470, 412],
    [420, 420],
    [372, 450],
    [358, 500],
    [362, 548],
    [300, 575],
    [200, 562],
    [125, 520],
    [62, 440],
  ],
  true,
)

function toSegment({ x, z }: At, [ax, az]: Point, [bx, bz]: Point): number {
  const [dx, dz] = [bx - ax, bz - az]
  const share = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
  const t = Math.min(1, Math.max(0, share))
  return Math.hypot(ax + dx * t - x, az + dz * t - z)
}
export function distanceTo(line: Line, at: At, closed = false): number {
  let best = Infinity
  for (let i = closed ? 0 : 1; i < line.length; i++)
    best = Math.min(best, toSegment(at, line[(i || line.length) - 1], line[i]))
  return best
}
function isInside(ring: Line, { x, z }: At) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]
    const [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside
  }
  return inside
}

export const offPath = (at: At) =>
  Math.min(
    ...PATHS.map(({ half, line }) => distanceTo(line, at) - half),
    ...SQUARES.map(({ x, z, r }) => Math.hypot(at.x - x, at.z - z) - r),
  )

const spanOf = (line: Line) => {
  const [xs, zs] = [line.map(([x]) => x), line.map(([, z]) => z)]
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  }
}
const inSpan = (
  { minX, maxX, minZ, maxZ }: ReturnType<typeof spanOf>,
  { x, z }: At,
  room: number,
) => x > minX - room && x < maxX + room && z > minZ - room && z < maxZ + room
const SHORES = LAKES.map((shore) => ({ shore, span: spanOf(shore) }))
const RAPIDS_SPAN = spanOf(RAPIDS.line)
export const isWet = (at: At, room = 0) =>
  SHORES.some(
    ({ shore, span }) =>
      inSpan(span, at, room) &&
      (isInside(shore, at) || (room > 0 && distanceTo(shore, at, true) < room)),
  ) ||
  (inSpan(RAPIDS_SPAN, at, RAPIDS.half + room) &&
    distanceTo(RAPIDS.line, at, true) < RAPIDS.half + room)

export const GATE = { x: MIDDLE.x - 204, z: onMap([-10, 487])[1], half: 5.4 }
export const ARRIVAL = { x: GATE.x - 15, z: GATE.z, turn: Math.PI / 2 }

export type House = At & { w: number; d: number; walls: number; rise: number }
export const GATEHOUSES: ReadonlyArray<House> = [-1, 1].map((side) => ({
  x: GATE.x,
  z: GATE.z + side * (GATE.half + 4),
  w: 7,
  d: 8,
  walls: 3.7,
  rise: 4.2,
}))
export const HUTS: ReadonlyArray<House> = [
  [110, 472],
  [372, 292],
  [500, 372],
  [742, 412],
  [420, 118],
].map((at) => {
  const [x, z] = onMap(at as unknown as Point)
  return { x, z, w: 5, d: 4.4, walls: 2.6, rise: 2.4 }
})
export const BOOTHS = [-1.9, 1.9].map((aside) => ({
  x: GATE.x,
  z: GATE.z + aside,
  w: 2.2,
  d: 0.9,
}))
export const BOARD = { x: GATE.x + 17, z: GATE.z - 11, turn: -Math.PI / 5 }

export const COASTER = { x: MIDDLE.x + 176, z: MIDDLE.z }
export const STATION = {
  x: COASTER.x - 2.9,
  z: COASTER.z + 14,
  w: 8.6,
  d: 34,
}
export const TRACKS = {
  minX: COASTER.x - 1.15,
  maxX: COASTER.x + 116,
  minZ: COASTER.z - 170,
  maxZ: COASTER.z + 122,
}
export const STATION_POSTS: ReadonlyArray<At> = [-2, 6, 14, 22, 30].map(
  (z) => ({ x: COASTER.x - 6.6, z: COASTER.z + z }),
)

const here = (x: number, z: number) => ({ x: MIDDLE.x + x, z: MIDDLE.z + z })
const area = (minX: number, maxX: number, minZ: number, maxZ: number) => ({
  ...here((minX + maxX) / 2, (minZ + maxZ) / 2),
  w: maxX - minX,
  d: maxZ - minZ,
})
export const PLATFORMS = {
  kalmar: area(48, 66, 6.4, 11.4),
  nachtflug: area(16, 36, -121.2, -116),
  heidebahnWest: area(-189.4, -186, -6, 14),
  heidebahnEast: area(153.7, 157.4, -56, -34),
  wildwasser: area(-14, -3, 104.2, 108.6),
} as const
export const CENTRES = {
  freifall: here(-20, -86),
  riesenrad: here(41.6, 36.5),
  kettenflieger: here(152, 50),
  windjammer: here(-139.5, 64),
  karussell: here(-188, 85),
} as const
export const NACHTFLUG_WOODS = area(-34, 172, -186.2, -121.6)
export const NACHTFLUG_YARD = area(39.5, 172, -121.8, -116.2)
const RIDES_KEEP_CLEAR: ReadonlyArray<Block> = [
  NACHTFLUG_WOODS,
  NACHTFLUG_YARD,
  area(30, 74, 0, 6.4),
]

type Placed = At & { turn: number }
const FACES = {
  north: Math.PI,
  south: 0,
  east: Math.PI / 2,
  west: -Math.PI / 2,
}
const FRONT_TO_MIDDLE_M = 0.75
export const STALL = { w: STAND.width, d: STAND.depth + 0.22 }
export const STALLS: ReadonlyArray<Placed> = (
  [
    [-198, 69.6, 'north'],
    [-14, 7.4, 'north'],
    [63, 30.4, 'north'],
    [159, 26.6, 'north'],
  ] satisfies Array<[number, number, keyof typeof FACES]>
).map(([x, z, way]) => {
  const turn = FACES[way]
  return {
    ...here(
      x + Math.sin(turn) * FRONT_TO_MIDDLE_M,
      z + Math.cos(turn) * FRONT_TO_MIDDLE_M,
    ),
    turn,
  }
})
export const TERRACE: ReadonlyArray<Placed> = [
  { ...here(-9.8, 8.6), turn: 0.4 },
  { ...here(-6.2, 8), turn: 1.9 },
  { ...here(-7.8, 11.6), turn: 2.7 },
]
export const PAVED: ReadonlyArray<At & { r: number }> = [
  ...STALLS.map(({ x, z, turn }) => ({
    x: x + Math.sin(turn) * 1.4,
    z: z + Math.cos(turn) * 1.4,
    r: 4,
  })),
  { ...here(-8.4, 8.8), r: 5 },
]
export const FOUNTAINS = [
  { ...here(-185.4, 68.6), r: 2 },
  { ...here(-32.6, -9.4), r: 2.4 },
]
export const HEAD = here(190, 5)
export const WRECK = { x: 26, z: -14 }
export const HEAD_LIFT_M = 5

export const LAMPS: ReadonlyArray<At> = (
  [
    [-44, 456],
    [-44, 518],
    [30, 502],
    [62, 455],
    [143, 456],
    [228, 384],
    [290, 342],
    [356, 332],
    [406, 294],
    [462, 336],
    [540, 338],
    [586, 386],
    [680, 398],
    [750, 388],
    [815, 348],
    [885, 382],
    [884, 334],
    [414, 226],
    [398, 150],
    [604, 178],
    [650, 180],
    [330, 60],
    [312, 440],
    [415, 370],
    [480, 616],
    [640, 612],
    [780, 474],
    [120, 570],
  ] satisfies Array<Point>
).map((at) => {
  const [x, z] = onMap(at)
  return { x, z }
})

const HOUSES_END = GATE.half + 8
export const FENCES = [
  [PARK.minZ, GATE.z - HOUSES_END],
  [GATE.z + HOUSES_END, PARK.maxZ],
] as const
const upright = ({ turn }: { turn: number }) => Math.abs(Math.sin(turn)) > 0.5
export const BLOCKS: ReadonlyArray<Block> = [
  ...[...GATEHOUSES, ...HUTS].map(({ x, z, w, d }) => ({ x, z, w, d })),
  ...BOOTHS,
  ...STALLS.map((stall) => ({
    x: stall.x - Math.sin(stall.turn) * FRONT_TO_MIDDLE_M,
    z: stall.z - Math.cos(stall.turn) * FRONT_TO_MIDDLE_M,
    w: upright(stall) ? STALL.d : STALL.w,
    d: upright(stall) ? STALL.w : STALL.d,
  })),
].map((block) => ({ ...block, tall: true as const }))
const KEPT_CLEAR: ReadonlyArray<Block> = [
  ...BLOCKS,
  ...RIDES_KEEP_CLEAR,
  ...Object.values(PLATFORMS),
  { x: BOARD.x, z: BOARD.z, w: 2.4, d: 2.4 },
  {
    x: (TRACKS.minX + TRACKS.maxX) / 2,
    z: (TRACKS.minZ + TRACKS.maxZ) / 2,
    w: TRACKS.maxX - TRACKS.minX,
    d: TRACKS.maxZ - TRACKS.minZ,
  },
  STATION,
  ...LAMPS.map((at) => ({ ...at, w: 0.3, d: 0.3 })),
  ...TERRACE.map(({ x, z }) => ({ x, z, w: 1.6, d: 1.6 })),
  ...FOUNTAINS.map(({ x, z, r }) => ({ x, z, w: r * 2, d: r * 2 })),
]
const isNearBlock = ({ x, z }: At, room: number) =>
  KEPT_CLEAR.some(
    (block) =>
      Math.abs(x - block.x) < block.w / 2 + room &&
      Math.abs(z - block.z) < block.d / 2 + room,
  )
const FISHING_AT: ReadonlyArray<At> = WATERS.flatMap((water: Water) =>
  water.lake ? water.stands : [],
)
const isNearFishing = (at: At, room: number) =>
  FISHING_AT.some(({ x, z }) => Math.hypot(at.x - x, at.z - z) < room)

export type Furniture = Placed & { kind: 'bench' | 'bin' | 'bed' }
const FURNISHED_EVERY_M = 17
const BESIDE_PATH_M = 1.5
const KINDS = ['bench', 'bed', 'bin'] as const
const FENCED: ReadonlyArray<At & { r: number }> = [
  { ...CENTRES.freifall, r: 9 },
  { ...CENTRES.riesenrad, r: 16 },
  { ...CENTRES.kettenflieger, r: 13 },
  { ...CENTRES.windjammer, r: 12 },
  { ...CENTRES.karussell, r: 11 },
]
const isNearSquare = (at: At, room: number) =>
  SQUARES.some(({ x, z, r }) => Math.hypot(at.x - x, at.z - z) < r + room)
function furnish(): Array<Furniture> {
  const placed: Array<Furniture> = []
  PATHS.forEach(({ half, line }, path) => {
    let gone = 5
    line.forEach(([ax, az], i) => {
      if (!i) return
      const [bx, bz] = line[i - 1]
      const long = Math.hypot(ax - bx, az - bz)
      gone += long
      if (gone < FURNISHED_EVERY_M || long < 0.01) return
      const [dx, dz] = [(ax - bx) / long, (az - bz) / long]
      const side = (placed.length + path) % 2 ? 1 : -1
      const out = half + BESIDE_PATH_M
      const at = { x: ax - dz * side * out, z: az + dx * side * out }
      if (
        !inPark(at, -3) ||
        offPath(at) < BESIDE_PATH_M - 0.3 ||
        isWet(at, 1.2) ||
        distanceTo(RAILWAY, at, true) < 2.6 ||
        FENCED.some(({ x, z, r }) => Math.hypot(x - at.x, z - at.z) < r) ||
        isNearSquare(at, 2.5) ||
        isNearFishing(at, 6) ||
        isNearBlock(at, 3.5)
      )
        return
      gone = 0
      placed.push({
        ...at,
        turn: Math.atan2(dz * side, -dx * side),
        kind: KINDS[placed.length % KINDS.length],
      })
    })
  })
  return placed
}
export const FURNITURE = furnish()
export const BENCHES: ReadonlyArray<Placed> = [
  ...FURNITURE.filter(({ kind }) => kind === 'bench'),
  ...[PLATFORMS.heidebahnWest, PLATFORMS.heidebahnEast].flatMap(({ x, z }) =>
    [-3, 3].map((aside) => ({ x: x + 1, z: z + aside, turn: FACES.west })),
  ),
]
const PLANTERS_APART_M = 0.5
export const PLANTERS: ReadonlyArray<Placed> = FURNITURE.filter(
  ({ kind }) => kind === 'bed',
).flatMap(({ x, z, turn }) =>
  [-PLANTERS_APART_M, PLANTERS_APART_M].map((aside) => ({
    x: x + Math.cos(turn) * aside,
    z: z - Math.sin(turn) * aside,
    turn,
  })),
)
export const BINS: ReadonlyArray<At> = FURNITURE.filter(
  ({ kind }) => kind === 'bin',
)
export function seededDice(x: number, z: number, salt = 0) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453
  return value - Math.floor(value)
}

const TREE_CLEARANCE_M = {
  path: 4,
  water: 3,
  railway: 3.6,
  block: 4,
  fishing: 9,
}
const CLEARINGS: ReadonlyArray<At & { r: number }> = [
  { ...CENTRES.freifall, r: 11 },
  { ...CENTRES.riesenrad, r: 20 },
  { ...CENTRES.kettenflieger, r: 16 },
  { ...CENTRES.windjammer, r: 13 },
  { ...CENTRES.karussell, r: 13 },
]
const TREE_TOP_M = 13
const UNDER_TRACK_M = 6
const lowTrack = () =>
  nachtflugTrack().spots.filter(({ y }, i) => i % 6 === 0 && y < TREE_TOP_M + 4)
const isCleared = (at: At) =>
  CLEARINGS.some(({ x, z, r }) => Math.hypot(at.x - x, at.z - z) < r) ||
  Object.values(PLATFORMS).some(
    ({ x, z, w, d }) =>
      Math.abs(at.x - x) < w / 2 + 6 && Math.abs(at.z - z) < d / 2 + 5,
  ) ||
  (at.z < PLATFORMS.nachtflug.z &&
    lowTrack().some(
      ({ x, z }) =>
        Math.hypot(at.x - MIDDLE.x - x, at.z - MIDDLE.z - z) < UNDER_TRACK_M,
    ))
const KEPT_IN_THE_WOODS = KEPT_CLEAR.filter(
  (one) => one !== NACHTFLUG_WOODS && one !== NACHTFLUG_YARD,
)
const isTaken = (at: At) =>
  isCleared(at) ||
  FURNITURE.some(({ x, z }) => Math.hypot(at.x - x, at.z - z) < 2.6) ||
  isNearFishing(at, TREE_CLEARANCE_M.fishing) ||
  isWet(at, TREE_CLEARANCE_M.water) ||
  offPath(at) < TREE_CLEARANCE_M.path ||
  distanceTo(RAILWAY, at, true) < TREE_CLEARANCE_M.railway ||
  (Math.abs(at.z - GATE.z) < 24 && at.x < GATE.x + 22) ||
  (Math.abs(at.z - STATION.z) < 26 && Math.abs(at.x - STATION.x) < 14) ||
  KEPT_IN_THE_WOODS.some(
    ({ x, z, w, d }) =>
      Math.abs(at.x - x) < w / 2 + TREE_CLEARANCE_M.block &&
      Math.abs(at.z - z) < d / 2 + TREE_CLEARANCE_M.block,
  )

const TREE_GRID_M = 8.5
const WOODS_DEPTH_M = 46

export function parkTrees(): Array<number> {
  const trees: Array<number> = []
  for (
    let x = PARK.minX - WOODS_DEPTH_M;
    x < PARK.maxX + WOODS_DEPTH_M;
    x += TREE_GRID_M
  )
    for (
      let z = PARK.minZ - WOODS_DEPTH_M;
      z < PARK.maxZ + WOODS_DEPTH_M;
      z += TREE_GRID_M
    ) {
      const at = {
        x: x + seededDice(x, z, 1) * TREE_GRID_M * 0.8,
        z: z + seededDice(x, z, 2) * TREE_GRID_M * 0.8,
      }
      const inside = inPark(at, -14)
      if (seededDice(x, z, 3) > (inside ? 0.4 : 0.88) || isTaken(at)) continue
      const isPine = seededDice(x, z, 4) < (inside ? 0.12 : 0.6)
      const size = 7 + seededDice(x, z, 5) * (inside ? 4 : 6)
      trees.push(
        Math.round(at.x * 10),
        Math.round(at.z * 10),
        Math.round(size),
        isPine ? 1 : 0,
      )
    }
  return trees
}

const HEATHER_EVERY_M = 5
const HEATHER_BESIDE_PATH_M = 0.7
function heath() {
  const patches: Array<At & { r: number }> = []
  for (const { half, line } of PATHS) {
    let gone = 0
    line.forEach(([ax, az], i) => {
      if (!i) return
      const [bx, bz] = line[i - 1]
      const long = Math.hypot(ax - bx, az - bz)
      gone += long
      if (gone < HEATHER_EVERY_M || long < 0.01) return
      gone = seededDice(ax, az, 6) * 3
      for (const side of [-1, 1]) {
        const dice = (salt: number) => seededDice(ax * side, az, salt)
        if (dice(7) < 0.4) continue
        const r = 0.8 + dice(8) * 1.5
        const out = half + HEATHER_BESIDE_PATH_M + r + dice(9) ** 2 * 6
        const at = {
          x: ax - ((az - bz) / long) * side * out,
          z: az + ((ax - bx) / long) * side * out,
        }
        const isFree =
          inPark(at, -r - 1.5) &&
          offPath(at) > r + HEATHER_BESIDE_PATH_M - 0.1 &&
          !isWet(at, r + 0.6) &&
          distanceTo(RAILWAY, at, true) > r + 1.8 &&
          !isNearBlock(at, r + 0.6) &&
          !isNearFishing(at, r + 3) &&
          !PAVED.some(
            (one) => Math.hypot(at.x - one.x, at.z - one.z) < one.r + r,
          ) &&
          !FENCED.some(
            (one) => Math.hypot(at.x - one.x, at.z - one.z) < one.r + r,
          ) &&
          !FURNITURE.some(
            ({ x, z }) => Math.hypot(at.x - x, at.z - z) < r + 1.1,
          )
        if (isFree) patches.push({ ...at, r })
      }
    })
  }
  return patches
}
export type Patch = At & { r: number; hollow?: number }
export const HEATHER: ReadonlyArray<Patch> = [
  ...heath(),
  ...FOUNTAINS.map(({ x, z, r }) => ({
    x,
    z,
    r: r + 0.5,
    hollow: r + 0.04,
  })),
]
