import type { Block } from '../../world/levels'

/**
 * The Heide Park, drawn after a map of the real one: the big lake in the north
 * east, the winding one in the west, the rafting course in the south, the paths
 * that meet in the middle, and the railway around it all. Everything is closer
 * together, or it would take minutes to walk anywhere.
 */

type At = { x: number; z: number }
type Point = readonly [x: number, z: number]
type Line = ReadonlyArray<Point>

/** The real place, north east of Soltau. */
export const MIDDLE = { x: 2330, z: -4430 }
/** Where you can walk, in metres from the middle. */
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

/** Lines are drawn on a map of this size, with this many metres a dot. */
const MAP = { x: 506, z: 326, metres: 0.4 }
const onMap = ([x, z]: Point): Point => [
  MIDDLE.x + (x - MAP.x) * MAP.metres,
  MIDDLE.z + (z - MAP.z) * MAP.metres,
]

/** A smooth line through some points, in metres. */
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

/** The shores of the lakes. */
export const LAKES: ReadonlyArray<Line> = [
  // The big one.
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
  // Its arm in the north.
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
  // The winding one, with an island.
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
  // Below it, where logs come down one day.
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
  // A pond.
  [
    [296, 530],
    [320, 511],
    [349, 516],
    [340, 540],
    [312, 551],
  ],
  // Two inside the rafting course.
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

/** The rafting course, and how wide it is. */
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

/** Paths, with half their width in metres. The first ones are the widest. */
export const PATHS: ReadonlyArray<{ half: number; line: Array<Point> }> = (
  [
    // From the gate to the middle.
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
    // Along the south of the big lake, to the roller coaster.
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
    // Around the big lake.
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
    // The south.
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
    // Across the middle.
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
    // The north west.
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
    // Around the green in the middle.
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
  ] satisfies Array<[number, Array<Point>]>
).map(([half, line]) => ({ half, line: smooth(line, false) }))

/** Round squares, where more people have room. */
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

/** The railway around the park. */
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
/** How far a point is from a line. */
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

/** How far it is from a path or a square, or below 0 on one. */
export const offPath = (at: At) =>
  Math.min(
    ...PATHS.map(({ half, line }) => distanceTo(line, at) - half),
    ...SQUARES.map(({ x, z, r }) => Math.hypot(at.x - x, at.z - z) - r),
  )

/** Whether somebody would get wet there, or closer to it than `room`. */
export const isWet = (at: At, room = 0) =>
  LAKES.some(
    (shore) =>
      isInside(shore, at) || (room > 0 && distanceTo(shore, at, true) < room),
  ) || distanceTo(RAPIDS.line, at, true) < RAPIDS.half + room

/** The gate is in the west, where everybody arrives. */
export const GATE = { x: MIDDLE.x - 204, z: onMap([-10, 487])[1], half: 5.4 }
export const ARRIVAL = { x: GATE.x - 15, z: GATE.z, turn: Math.PI / 2 }

/** A house with its gables in the east and the west. */
export type House = At & { w: number; d: number; walls: number; rise: number }
export const GATEHOUSES: ReadonlyArray<House> = [-1, 1].map((side) => ({
  x: GATE.x,
  z: GATE.z + side * (GATE.half + 4),
  w: 7,
  d: 8,
  walls: 3.7,
  rise: 4.2,
}))
/** Kiosks along the way, where there will be more one day. */
export const HUTS: ReadonlyArray<House> = [
  [130, 468],
  [372, 292],
  [500, 372],
  [742, 412],
  [420, 118],
].map((at) => {
  const [x, z] = onMap(at as unknown as Point)
  return { x, z, w: 5, d: 4.4, walls: 2.6, rise: 2.4 }
})
/** Booths between the ways in, and how wide they are. */
export const BOOTHS = [-1.9, 1.9].map((aside) => ({
  x: GATE.x,
  z: GATE.z + aside,
  w: 2.2,
  d: 0.9,
}))
/** The board with the map on it, just behind the gate. */
export const BOARD = { x: GATE.x + 17, z: GATE.z - 11, turn: -Math.PI / 5 }

/** Where the roller coaster is: the middle of its track in the station. */
export const COASTER = { x: MIDDLE.x + 176, z: MIDDLE.z }
/** The station. The track runs north along its eastern side. */
export const STATION = {
  x: COASTER.x - 2.9,
  z: COASTER.z + 14,
  w: 8.6,
  d: 34,
}
/** From here on it is only for the train. */
export const TRACKS = {
  minX: COASTER.x - 1.15,
  maxX: COASTER.x + 116,
  minZ: COASTER.z - 170,
  maxZ: COASTER.z + 122,
}
const POST = 0.3
/** The roof of the station stands on these. */
export const STATION_POSTS: ReadonlyArray<At> = [-2, 6, 14, 22, 30].map(
  (z) => ({ x: COASTER.x - 6.6, z: COASTER.z + z }),
)

export const LAMPS: ReadonlyArray<At> = (
  [
    [-44, 456],
    [-44, 518],
    [30, 502],
    [62, 455],
    [160, 458],
    [228, 384],
    [290, 342],
    [356, 332],
    [406, 294],
    [462, 336],
    [540, 338],
    [612, 390],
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

const wall = (from: number, to: number): Block => ({
  x: GATE.x,
  z: (from + to) / 2,
  w: 0.3,
  d: to - from,
})
const HOUSES_END = GATE.half + 8
export const FENCES = [
  [PARK.minZ, GATE.z - HOUSES_END],
  [GATE.z + HOUSES_END, PARK.maxZ],
] as const
export const BLOCKS: ReadonlyArray<Block> = [
  ...[...GATEHOUSES, ...HUTS].map(({ x, z, w, d }) => ({
    x,
    z,
    w,
    d,
    tall: true as const,
  })),
  ...FENCES.map(([from, to]) => wall(from, to)),
  ...BOOTHS,
  { x: BOARD.x, z: BOARD.z, w: 1.8, d: 1.5 },
  {
    x: (TRACKS.minX + TRACKS.maxX) / 2,
    z: (TRACKS.minZ + TRACKS.maxZ) / 2,
    w: TRACKS.maxX - TRACKS.minX,
    d: TRACKS.maxZ - TRACKS.minZ,
  },
  ...STATION_POSTS.map((at) => ({ ...at, w: POST, d: POST })),
  ...LAMPS.map((at) => ({ ...at, w: 0.24, d: 0.24 })),
]

/** The same "random" number for the same place, on every computer. */
export function seededDice(x: number, z: number, salt = 0) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453
  return value - Math.floor(value)
}

/** Trees keep this far from a path, and from anything else. */
const TREE_CLEARANCE_M = { path: 1.8, water: 1.6, railway: 2.6, block: 2.4 }
const isTaken = (at: At) =>
  isWet(at, TREE_CLEARANCE_M.water) ||
  offPath(at) < TREE_CLEARANCE_M.path ||
  distanceTo(RAILWAY, at, true) < TREE_CLEARANCE_M.railway ||
  // Nothing in front of the gate, or it could not be seen.
  (Math.abs(at.z - GATE.z) < 24 && at.x < GATE.x + 22) ||
  (Math.abs(at.z - STATION.z) < 26 && Math.abs(at.x - STATION.x) < 14) ||
  BLOCKS.some(
    ({ x, z, w, d }) =>
      Math.abs(at.x - x) < w / 2 + TREE_CLEARANCE_M.block &&
      Math.abs(at.z - z) < d / 2 + TREE_CLEARANCE_M.block,
  )

/** One tree at most in every square of this size. Closer around the park. */
const TREE_GRID_M = 8.5
/** How far the woods around the park go on. */
const WOODS_DEPTH_M = 46

/** Four numbers a tree, as in town.json: x and z in decimetres, size and kind. */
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
      if (seededDice(x, z, 3) > (inside ? 0.42 : 0.88) || isTaken(at)) continue
      // Pines in the woods, as everywhere in the Heide.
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
