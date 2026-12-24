import { shade, tint } from './builder'
import type { Tint, Vec } from './builder'
import {
  awning,
  beams,
  fill,
  openings,
  wallAroundOpenings,
  planks,
} from './facade'
import type { Finish } from './facade'
import { FRONT_DOOR, JOBS, LIVING_ROOM_WINDOW } from './places'
import {
  chimney,
  cover,
  frameAlongLongestWall,
  roofOver,
  cutIntoWings,
} from './roof'
import { SCAN_REPEATS_EVERY_M, WHITE, Wall, pane, under } from './wall'
import type { Parts } from './wall'
import { SHOPS as DONER } from '../../../convex/lib/doner'
import { PRACTICE } from '../../../convex/lib/insurance'
import { POST_OFFICE as POST } from '../../../convex/lib/post'
import { REGISTRY_FRONT as REGISTRY } from '../features/family/places'
import { WORK_DOOR } from '../features/offices/places'
import { WINDOW as GRANDMA } from '../features/people/grandma'
import { STATION as POLICE } from '../features/police/places'
import { LETTERBOX_BESIDE_DOOR_M, TAX_OFFICE } from '../features/tax/places'
import { chance } from './town'
import type { Building, Point, Town } from './town'

const list = (...colors: Array<string>) => colors.map((hex) => tint(hex))
const PLASTERS = list(
  '#ebe4d3',
  '#e2d3ae',
  '#dcc58f',
  '#eeeae0',
  '#d3c8b4',
  '#cdb488',
  '#dfc0a8',
  '#c3cabf',
  '#d9d6cd',
)
const BRICKS = list('#ffffff', '#ffdcc8', '#ffe9d2', '#ffd0b4', '#e6d2ca')
const ROOFS = list(
  '#ffffff',
  '#f0d2c2',
  '#ffe2d2',
  '#dcb8a6',
  '#b89484',
  '#7d6a62',
  '#5d626b',
)
const TIMBER = list('#6b5240', '#4a3a2f', '#7d614b')
const FRAMES = list('#f4f2ec', '#f4f2ec', '#e9e6dd', '#6a4a36', '#4a4f52')
const EDGES = list('#d9d6cd', '#8b8f91', '#5a4231', '#b5b2a8')
const BOARDS = list('#5b4636', '#3a3532', '#8b6b50', '#b9b2a4')
const FLAT_ROOF = list('#8d8c88', '#a3a19b', '#77777a', '#b7b4ac')
const FASCIAS = list('#26302e', '#ece5d6', '#3b2a22', '#dfe3dc')

export type Look = {
  wall?: 'brick' | 'plaster' | 'timber'
  paint?: Tint
  beams?: Tint
  roofPaint?: Tint
  frame?: Tint
  floors?: number
  pitch?: number
  shop?: boolean
  around?: Finish['around']
  /** False if something else is its door. */
  door?: boolean
  /** Metres for each window. */
  each?: number
  /** Where a wall has to stay free. */
  taken?: ReadonlyArray<Taken>
  /** Upright boards instead of plaster. */
  boards?: boolean
  /** Upright boards on the gables only, in this colour. */
  gable?: Tint
  /** Which sign from the sheet hangs above the shop. */
  sign?: number
}

export const SIGNS = [
  'Café Erika',
  'Backstube Vogel',
  'Blumen Lindhorst',
  'Buchhandlung Eule',
  'Salz & Honig',
  'Wollwerk',
  'Uhren Petersen',
  'Optik Klarblick',
  'Schuhhaus Wendt',
  'Teekontor',
  'Radwerkstatt',
  'Papier & Feder',
  'Eiscafé Fiocco',
  'Käseglocke',
  'Haarwerk',
  'Heideladen',
]

/** Doors that somebody has to find where the game says they are. */
const DOORS_THE_GAME_NEEDS: ReadonlyArray<Point> = [
  FRONT_DOOR,
  POLICE,
  PRACTICE,
  ...Object.values(JOBS),
].map(({ x, z }) => [x, z])
type Taken = { at: Point; half: number; up: number; top: number }
/** What other parts of the game hang on a wall or put in front of it. */
const WALLS_IN_USE: ReadonlyArray<Taken> = [
  { at: [WORK_DOOR.x, WORK_DOOR.z], half: 2, up: 0, top: 3.7 },
  { at: [REGISTRY.x, REGISTRY.z], half: 1.9, up: 0, top: 3.4 },
  { at: [TAX_OFFICE.x, TAX_OFFICE.z], half: 1.7, up: 0, top: 3.6 },
  {
    at: [TAX_OFFICE.x - LETTERBOX_BESIDE_DOOR_M, TAX_OFFICE.z],
    half: 0.6,
    up: 0,
    top: 1.7,
  },
  // Only the signs, because the doors under them belong to the houses.
  { at: [POLICE.x, POLICE.z], half: 1.4, up: 2.75, top: 3.4 },
  { at: [PRACTICE.x, PRACTICE.z], half: 2.4, up: 2.75, top: 3.4 },
  { at: [GRANDMA.x, GRANDMA.z], half: 1.1, up: 2.8, top: 5.3 },
  {
    at: [LIVING_ROOM_WINDOW.x, LIVING_ROOM_WINDOW.z],
    half: 1.3,
    up: 2.8,
    top: 5.7,
  },
  ...Object.values(DONER).map(({ x, z }): Taken => ({
    at: [x, z],
    half: 2.2,
    up: 0,
    top: 3.4,
  })),
  { at: [POST.x, POST.z], half: 2.4, up: 0, top: 3.6 },
  // The way into the museum.
  { at: [-90.8, -152.2], half: 1.7, up: 0, top: 3 },
]

const beside = (wall: Wall, spot: Point) => {
  const { along, out } = wall.find(spot)
  return along > 0 && along < wall.length && Math.abs(out) < 3.2 ? [along] : []
}
const near = (wall: Wall, spots: ReadonlyArray<Point>) =>
  spots.flatMap((spot) => beside(wall, spot))

/** Whether there is a shop on the ground floor. Some have closed for good. */
export const hasShop = ({ shops, kind, centre }: Building) =>
  kind !== 1 && shops.length > 0 && chance(centre[0], centre[1], 4) < 0.86

export function build(
  parts: Parts,
  town: Town,
  building: Building,
  detail: 'street' | 'near' | 'far',
  look: Look = {},
) {
  const { ring, centre, area, kind } = building
  const seed = (salt: number) => chance(centre[0], centre[1], salt)
  const pick = <T>(from: ReadonlyArray<T>, salt: number) =>
    from[Math.floor(seed(salt) * from.length)]
  const street = detail === 'street'
  const shed = kind === 1
  const hall = kind === 3 || (area > 700 && kind !== 5 && kind !== 4)

  const style =
    look.wall ??
    (shed || hall
      ? seed(1) < 0.4
        ? 'brick'
        : 'plaster'
      : street && building.shops.length && seed(1) < 0.24
        ? 'timber'
        : seed(1) < 0.58
          ? 'brick'
          : 'plaster')
  const floors = look.floors ?? (shed ? 1 : floorsOf(building, hall))
  const shop = look.shop ?? hasShop(building)
  const ground = shed ? 2.5 : shop ? 3.6 : hall ? 4.4 : 3
  const eave = ground + (floors - 1) * 2.85 + (shed ? 0 : 0.35) + (hall ? 1 : 0)
  // Between the beams there is plaster, or bricks as in most of the Heide.
  const bricks = style === 'brick' || (style === 'timber' && seed(2) < 0.5)
  const wallPaint =
    look.paint ??
    (bricks
      ? pick(BRICKS, 5)
      : hall
        ? tint('#c4c1b8')
        : style === 'timber'
          ? tint('#e9e3d4')
          : pick(PLASTERS, 5))
  const into = bricks ? parts.brick : parts.plaster
  const tile = bricks
    ? SCAN_REPEATS_EVERY_M.brick
    : SCAN_REPEATS_EVERY_M.plaster
  const frame = look.frame ?? pick(FRAMES, 6)
  const beam = look.beams ?? (style === 'timber' ? pick(TIMBER, 7) : undefined)
  const finish: Finish = {
    frame,
    wall: bricks ? shade(tint('#9a6a58'), 1) : wallPaint,
    around:
      look.around ??
      (style === 'brick'
        ? 'brick'
        : style === 'timber' || hall
          ? 'plain'
          : (['band', 'shutters', 'plain'] as const)[Math.floor(seed(17) * 3)]),
    small: style === 'timber' || seed(18) < 0.2,
  }

  const flat =
    building.roof === 5 ||
    (building.roof === 0 && (hall || (shed ? seed(12) < 0.75 : area > 420)))
  const old = street && (building.shops.length > 0 || style === 'timber')
  const roof = {
    eave,
    pitch: look.pitch ?? (shed ? 0.5 : old ? 1.05 : 0.72 + seed(14) * 0.3),
    hip:
      building.roof === 3 || building.roof === 4
        ? 0
        : building.roof === 2
          ? 0.55
          : building.roof === 0 && seed(15) < 0.16
            ? 0.55
            : Infinity,
  }
  const parted = flat
    ? []
    : ring.length > 5 && area < frameAlongLongestWall(ring).size * 0.88
      ? cutIntoWings(ring)
      : [ring]
  const heights = parted.map((wing) => roofOver(wing, roof))
  const free = (x: number, z: number) => town.inBuilding(x, z) === undefined

  const doorway = street && !hall && !shed && look.door !== false
  const known = doorway
    ? ring.findIndex(
        (point, index) =>
          near(
            new Wall(point, ring[(index + 1) % ring.length]),
            DOORS_THE_GAME_NEEDS,
          ).length,
      )
    : -1
  let doorDone = false
  let signs = 0
  const side = (point: Point, index: number) => {
    const wall = new Wall(point, ring[(index + 1) % ring.length])
    if (wall.length < 0.05) return
    const [mx, , mz] = wall.at(wall.length / 2, 0, 0.9)
    const plain = detail === 'far' || wall.length < 1.7 || shed || !free(mx, mz)
    // Only walls that a roof hangs over lie in its shade.
    const [ix, , iz] = wall.at(wall.length / 2, 0, 0)
    const gable = heights.some((height) => height(ix, iz) > eave + 0.5)
    under(parts, gable ? Infinity : eave, () => {
      if (plain) {
        wall.panel(into, [0, wall.length], [0, eave], wallPaint, { tile })
        if (
          shed &&
          street &&
          wall.length > 2.4 &&
          building.streets.includes(index)
        )
          garage(parts, wall, seed(19))
        return
      }
      const levels = Array.from({ length: floors }, (_, level) =>
        level === 0
          ? ([0, ground] as const)
          : ([ground + (level - 1) * 2.85, ground + level * 2.85] as const),
      )
      const faces = building.streets.includes(index)
      const isShop = shop && building.shops.includes(index)
      const here = doorway ? near(wall, DOORS_THE_GAME_NEEDS)[0] : undefined
      const wants =
        here ??
        (doorway && !doorDone && known < 0 && faces && wall.length > 3.6
          ? true
          : undefined)
      if (wants !== undefined) doorDone = true
      const clear = [...WALLS_IN_USE, ...(look.taken ?? [])].flatMap(
        ({ at, ...room }) =>
          beside(wall, at).map((along) => ({ along, ...room })),
      )
      const holes = openings(wall, {
        floors: levels,
        street: faces,
        shop: isShop,
        hall,
        seed: seed(9),
        door: wants,
        clear,
        each: look.each,
      })
      if (!street) {
        wall.panel(into, [0, wall.length], [0, eave], wallPaint, { tile })
        holes.forEach(({ s0, s1, y0, y1 }, at) =>
          pane(parts, wall, [s0, s1], [y0, y1], 'framed', seed(at + 40), 0.05),
        )
        return
      }
      const lintels = style === 'brick'
      wallAroundOpenings(
        into,
        wall,
        eave,
        holes,
        levels,
        wallPaint,
        tile,
        lintels,
      )
      holes.forEach((hole, at) =>
        fill(
          parts,
          wall,
          hole,
          {
            ...finish,
            frame: hole.kind === 'shop' ? shade(frame, 0.7) : frame,
            canopy: clear.every(
              ({ along, half }) =>
                along + half < hole.s0 - 0.4 || along - half > hole.s1 + 0.4,
            ),
          },
          chance(wall.from[0] + at, wall.from[1], hole.y0),
        ),
      )
      if (look.boards)
        planks(parts, wall, () => eave, 0.32, holes, shade(wallPaint, 0.6))
      if (beam) beams(parts, wall, eave, holes, levels, beam)
      if (isShop) {
        front(parts, wall, {
          sign: look.sign,
          named: signs++ < 1 && !clear.length,
          covered: !clear.length,
          seed: seed(20),
          beam,
        })
        return
      }
      // A plinth keeps the wall from growing straight out of the pavement.
      const doors = holes.filter(({ kind: what }) => what === 'door')
      const breaks = [
        0,
        ...doors.flatMap(({ s0, s1 }) => [s0, s1]),
        wall.length,
      ]
      const plinth = shade(tint(bricks ? '#5f5752' : '#7d7970'), 0.9)
      for (let i = 0; i < breaks.length; i += 2)
        wall.slab(parts.trim, [breaks[i], breaks[i + 1]], [0, 0.32], plinth, {
          deep: 0.04,
        })
      if (hall) return
      // Bricks on end mark the floors, and carry the roof.
      if (style === 'brick') {
        const course = shade(wallPaint, 0.84)
        const brickwork = { deep: 0.035, tile, turned: true }
        if (floors > 1 && seed(21) < 0.65)
          wall.slab(
            into,
            [0, wall.length],
            [ground - 0.1, ground + 0.13],
            course,
            brickwork,
          )
        if (!gable)
          for (const [y0, deep] of [
            [eave - 0.34, 0.04],
            [eave - 0.17, 0.09],
          ])
            wall.slab(into, [0, wall.length], [y0, y0 + 0.17], course, {
              ...brickwork,
              deep,
            })
        return
      }
      if (style !== 'plaster') return
      const line = shade(finish.around === 'plain' ? wallPaint : WHITE, 0.88)
      if (!gable)
        for (const [y0, y1, deep] of [
          [eave - 0.26, eave - 0.1, 0.07],
          [eave - 0.1, eave, 0.14],
        ])
          wall.slab(parts.trim, [0, wall.length], [y0, y1], line, { deep })
      if (floors > 1 && seed(21) < 0.6)
        wall.slab(
          parts.trim,
          [0, wall.length],
          [ground - 0.02, ground + 0.13],
          line,
          { deep: 0.05 },
        )
    })
  }
  ring.forEach(side)

  if (flat) {
    const top = eave
    parts.trim.plate(
      ring.map(([x, z]): Vec => [x, top, z]),
      pick(FLAT_ROOF, 13),
      () => [0, 0],
    )
    if (detail !== 'far')
      ring.forEach((point, index) => {
        const wall = new Wall(point, ring[(index + 1) % ring.length])
        if (wall.length < 0.5) return
        const length = wall.length + 0.1
        const middle = wall.length / 2
        const metal = tint('#7f8486')
        wall.block(
          parts.trim,
          middle,
          top - 0.3,
          [length, 0.62, 0.16],
          tint('#a8a6a0'),
          -0.12,
        )
        wall.block(
          parts.trim,
          middle,
          top + 0.32,
          [length + 0.06, 0.05, 0.26],
          metal,
          -0.17,
        )
      })
    if (area > 500) roofUnits(parts, town, building, top, seed)
    return
  }
  const boarded = look.gable ?? pick(BOARDS, 26)
  const gable =
    look.gable || (street && !beam && !look.boards && !shed && seed(25) < 0.3)
      ? {
          into: parts.wood,
          paint: boarded,
          tile: SCAN_REPEATS_EVERY_M.wood,
          boards: true,
        }
      : { into, paint: wallPaint, tile, boards: look.boards }
  const upper = street && !shed && (roof.pitch > 0.95 || floors > 1)
  for (const wing of parted)
    cover(parts, wing, {
      ...roof,
      paint: look.roofPaint ?? pick(ROOFS, 11),
      gable,
      detail: street,
      beams: beam,
      edge: pick(EDGES, 22),
      free,
      dormers: upper && roof.pitch > 0.95 && seed(23) < 0.38,
      skylights: upper && seed(24) < 0.4,
    })
  if (shed || detail === 'far') return
  // Chimneys, which every ridge in this town has.
  const { cos, sin, u, v, hu, hv } = frameAlongLongestWall(ring)
  const along = (seed(16) - 0.5) * hu
  const x = (u + along) * cos - v * sin
  const z = (u + along) * sin + v * cos
  if (town.inBuilding(x, z) === building && hv < 9)
    chimney(
      parts,
      [x, z],
      -Math.atan2(sin, cos),
      Math.max(eave, ...heights.map((height) => height(x, z))),
      tint('#f0d2c4'),
      street,
    )
}

/** The board above a shop, with its name and sometimes an awning. */
function front(
  parts: Parts,
  wall: Wall,
  {
    sign,
    named,
    covered,
    seed,
    beam,
  }: {
    sign: number | undefined
    named: boolean
    /** Whether there is room for an awning. */
    covered: boolean
    seed: number
    beam: Tint | undefined
  },
) {
  if (wall.length < 3) return
  const others = SIGNS.length - 1
  const number = sign ?? 1 + (Math.floor(seed * others) % others)
  const board = FASCIAS[number % 4]
  const [a, b] = [0.12, wall.length - 0.12]
  wall.slab(parts.trim, [a, b], [2.86, 3.42], board, { deep: 0.07 })
  wall.slab(
    parts.trim,
    [a - 0.06, b + 0.06],
    [3.42, 3.49],
    shade(board, 0.85),
    {
      deep: 0.16,
    },
  )
  if (beam)
    wall.slab(parts.wood, [0, wall.length], [3.5, 3.72], beam, {
      deep: 0.07,
      tile: SCAN_REPEATS_EVERY_M.wood,
      turned: true,
    })
  if (named && wall.length > 4)
    signPanel(
      parts,
      wall,
      number,
      wall.length / 2,
      3.14,
      Math.min(wall.length - 0.6, 4.2),
      0.078,
    )
  const pick = chance(...wall.from, 21)
  if (covered && pick > 0.62) awning(parts, wall, Math.floor(pick * 40))
}

/** An up-and-over door of ribbed metal. */
function garage(parts: Parts, wall: Wall, seed: number) {
  const middle = wall.length / 2
  const half = Math.min(1.2, middle - 0.15)
  const paint = tint(['#d2cfc6', '#8c9294', '#6b5240'][Math.floor(seed * 3)])
  const span = [middle - half, middle + half] as const
  wall.slab(
    parts.trim,
    [span[0] - 0.08, span[1] + 0.08],
    [0, 2.16],
    shade(paint, 0.6),
    {
      deep: 0.02,
    },
  )
  for (let y = 0.02; y < 2.05; y += 0.26)
    wall.slab(parts.trim, span, [y, y + 0.245], paint, {
      back: 0.02,
      deep: 0.02,
    })
}

export function signPanel(
  parts: Parts,
  wall: Wall,
  number: number,
  middle: number,
  up: number,
  width: number,
  out = 0.07,
) {
  const tall = width / 8
  const row = Math.floor(number / 2)
  const column = number % 2
  const rows = SIGNS.length / 2
  const left = middle - width / 2
  const corners = [
    [left, up - tall / 2],
    [left, up + tall / 2],
    [left + width, up + tall / 2],
    [left + width, up - tall / 2],
  ] as const
  // Seen from the street, a wall runs from right to left.
  parts.signs.face(
    corners.map(([s, y]) => wall.at(s, y, out)),
    [1, 1, 1],
    (_, index) => [
      (column + (index < 2 ? 1 : 0)) / 2,
      1 - (row + (index === 1 || index === 2 ? 0 : 1)) / rows,
    ],
  )
}

/** Vents and solar panels, which is what big flat roofs look like from above. */
function roofUnits(
  parts: Parts,
  town: Town,
  building: Building,
  top: number,
  seed: (salt: number) => number,
) {
  const { cos, sin, u, v, hu, hv } = frameAlongLongestWall(building.ring)
  const solar = seed(30) < 0.35
  const turn = -Math.atan2(sin, cos)
  const [gapU, gapV] = solar ? [3.6, 3] : [11, 9]
  for (let a = -hu + 4; a < hu - 3; a += gapU)
    for (let b = -hv + 4; b < hv - 3; b += gapV) {
      if (!solar && chance(a, b, seed(31)) < 0.55) continue
      const x = (u + a) * cos - (v + b) * sin
      const z = (u + a) * sin + (v + b) * cos
      if (town.inBuilding(x, z) !== building) continue
      if (solar) {
        // Only its top: there are thousands of them, seen from far above.
        const spot = (da: number, db: number, y: number): Vec => [
          x + da * cos - db * sin,
          top + y,
          z + da * sin + db * cos,
        ]
        parts.detail.facing(
          [0, 1, 0],
          [
            spot(-1.65, -0.85, 0.2),
            spot(1.65, -0.85, 0.2),
            spot(1.65, 0.85, 0.32),
            spot(-1.65, 0.85, 0.32),
          ],
          tint('#1c2534'),
        )
      } else
        parts.trim.box(
          [x, top, z],
          [1.2 + chance(a, b) * 1.6, 0.9, 1.4],
          turn,
          tint('#b9bbb9'),
        )
    }
}

function floorsOf({ floors, height, kind, area }: Building, hall: boolean) {
  if (hall) return 1
  if (floors) return Math.min(floors, 6)
  if (height) return Math.min(5, Math.max(1, Math.round((height - 1.8) / 2.9)))
  return kind === 0 && area < 170 ? 1 : 2
}
