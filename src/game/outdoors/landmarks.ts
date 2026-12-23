import { shade, tint } from './builder'
import type { Builder, Tint, Vec } from './builder'
import { build } from './houses'
import { fill } from './facade'
import { chimney, cover, surfaceWindow } from './roof'
import { LAMP_GLASS } from './lanterns'
import { TILE, Wall, pane, shapedPane, under } from './wall'
import { chance, contains } from './town'
import type { Parts } from './wall'
import type { Building, Point, Town } from './town'

/**
 * The places people in Soltau would recognise, built by hand on their real
 * outlines. Everything else comes from `build` in houses.ts.
 */

const STEEL = tint('#3a3f45')
const WHITE = tint('#f0ede4')

/** The four corners of a rectangle, walked the way outlines are. */
const rectangle = (
  frame: Frame,
  [u0, u1]: readonly [number, number],
  [v0, v1]: readonly [number, number],
): Array<Point> => [
  frame.at(u0, v0),
  frame.at(u1, v0),
  frame.at(u1, v1),
  frame.at(u0, v1),
]

/** A grid that lies along a building: u along it, v to its right. */
class Frame {
  readonly turn: number
  private readonly cos: number
  private readonly sin: number
  constructor(
    private readonly from: Point,
    towards: Point,
  ) {
    const angle = Math.atan2(towards[1] - from[1], towards[0] - from[0])
    this.cos = Math.cos(angle)
    this.sin = Math.sin(angle)
    this.turn = -angle
  }
  at(u: number, v: number): Point {
    return [
      this.from[0] + u * this.cos - v * this.sin,
      this.from[1] + u * this.sin + v * this.cos,
    ]
  }
  up(u: number, y: number, v: number): Vec {
    const [x, z] = this.at(u, v)
    return [x, y, z]
  }
  box(into: Builder, [u, y, v]: Vec, size: Vec, paint: Tint, turn = 0) {
    into.box(this.up(u, y, v), size, this.turn + turn, paint)
  }
}

const walls = (ring: ReadonlyArray<Point>, base = 0) =>
  ring.map(
    (point, index) => new Wall(point, ring[(index + 1) % ring.length], base),
  )

/** Upright bars with a rail on top. */
function railing(into: Builder, line: ReadonlyArray<Vec>, paint = STEEL) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const lift = ([x, y, z]: Vec, by: number): Vec => [x, y + by, z]
    into.bar(lift(a, 1.05), lift(b, 1.05), 0.055, paint)
    into.bar(lift(a, 0.1), lift(b, 0.1), 0.04, paint)
    const length = Math.hypot(b[0] - a[0], b[2] - a[2])
    const count = Math.max(1, Math.round(length / 0.16))
    for (let j = 0; j <= count; j++) {
      const t = j / count
      const foot: Vec = [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ]
      into.bar(foot, lift(foot, 1.05), 0.018, paint)
    }
  }
}

/** The toy museum: a green wooden house, a stair tower and a yellow box. */
function toyMuseum(parts: Parts, town: Town, house: Building) {
  const green = tint('#4a8d74')
  const pale = tint('#d5d4c8')
  const front = soldierWall(house)
  build(parts, town, house, 'street', {
    wall: 'plaster',
    paint: green,
    frame: tint('#ece6d2'),
    floors: 2,
    pitch: 0.8,
    shop: false,
    door: false,
    around: 'band',
    boards: true,
    each: 4.4,
    taken: [{ at: manAt(front), half: 1.45, up: 3.3, top: 6.5 }],
    roofPaint: tint('#d8ab98'),
  })
  walls(house.ring).forEach((wall) => {
    if (wall.length < 3) return
    wall.slab(parts.trim, [0, wall.length], [2.84, 3.02], pale, { deep: 0.07 })
    wall.slab(parts.trim, [0, wall.length], [3.02, 3.08], pale, { deep: 0.13 })
    for (const s of [0.16, wall.length - 0.16])
      wall.slab(parts.trim, [s - 0.16, s + 0.16], [0, 6.2], pale, {
        deep: 0.055,
      })
  })

  const ground = new Frame([-102.7, -158], [-108.3, -147.4])
  const long = 12
  // Local v grows towards the north-west, away from the green house.
  const wide = -6.6
  const block = (u: readonly [number, number], v: readonly [number, number]) =>
    rectangle(ground, u, v)
  // Rough concrete behind a net, with red creeper climbing up it.
  const tower = block([6.3, long - 0.2], [wide + 0.5, -0.4])
  const concrete = tint('#a3a19a')
  walls(tower).forEach((wall, side) => {
    wall.panel(parts.plaster, [0, wall.length], [0, 9], concrete, { tile: 2.5 })
    for (const y of [2.4, 4.8, 7.2])
      wall.panel(parts.trim, [0, wall.length], [y, y + 0.02], tint('#6f6d67'), {
        out: 0.006,
      })
    const wire = tint('#6d7274')
    for (let s = 0.25; s < wall.length; s += 0.5)
      wall.panel(parts.detail, [s, s + 0.012], [0.2, 8.8], wire, { out: 0.06 })
    for (let y = 0.5; y < 8.8; y += 0.5)
      wall.panel(parts.trim, [0.1, wall.length - 0.1], [y, y + 0.012], wire, {
        out: 0.06,
      })
    creeper(parts, wall, side)
  })
  // The box: flat, yellow, and hanging far out over the old house.
  const yellow = tint('#d9cb8d')
  const low = 9
  const high = 14.6
  const lean = 1.5
  const corner = (u: number, y: number, v: number) => ground.up(u, y, v)
  const [v0, v1] = [wide - 0.3, 0.4]
  const [u0, u1] = [-1.4, long + 0.2]
  const bottom = {
    a: corner(u0 + lean, low, v1),
    b: corner(u1, low, v1),
    c: corner(u1, low, v0),
    d: corner(u0 + lean, low, v0),
  }
  const top = {
    a: corner(u0, high + 0.9, v1),
    b: corner(u1, high, v1),
    c: corner(u1, high, v0),
    d: corner(u0, high + 0.9, v0),
  }
  const both = (
    corners: ReadonlyArray<Vec>,
    paint: Tint,
    into = parts.trim,
  ) => {
    into.face(corners, paint)
    into.face([...corners].reverse(), paint)
  }
  const mix = (a: Vec, b: Vec, t: number): Vec => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
  // Long panels, laid like bricks, with dark gaps between them.
  const gaps = shade(yellow, 0.4)
  for (const [from, to, topFrom, topTo, away] of [
    [bottom.a, bottom.b, top.a, top.b, 1],
    [bottom.d, bottom.c, top.d, top.c, -1],
  ] as const) {
    both([from, to, topTo, topFrom], gaps)
    const [ox, , oz] = ground.up(0, 0, away * 0.012)
    const [zx, , zz] = ground.up(0, 0, 0)
    const spot = (t: number, up: number): Vec => {
      const [x, y, z] = mix(mix(from, to, t), mix(topFrom, topTo, t), up)
      return [x + ox - zx, y, z + oz - zz]
    }
    const rows = 7
    for (let row = 0; row < rows; row++)
      for (let t = -((row * 0.37) % 0.4); t < 1; t += 0.4) {
        const [t0, t1] = [Math.max(0, t) + 0.001, Math.min(1, t + 0.4) - 0.001]
        const [y0, y1] = [row / rows + 0.004, (row + 1) / rows - 0.004]
        if (t1 - t0 < 0.01) continue
        both(
          [spot(t0, y0), spot(t1, y0), spot(t1, y1), spot(t0, y1)],
          shade(yellow, 0.92 + ((row * 7 + Math.round(t * 50)) % 5) * 0.03),
        )
      }
  }
  both([bottom.b, bottom.c, top.c, top.b], yellow)
  both([bottom.a, bottom.b, bottom.c, bottom.d], shade(yellow, 0.5))
  both([top.a, top.b, top.c, top.d], tint('#8f8f8a'))
  both([bottom.d, bottom.a, top.a, top.d], tint('#26323a'), parts.glass)
  const seam = shade(yellow, 0.62)
  for (const t of [0, 0.33, 0.66, 1])
    parts.trim.bar(mix(bottom.d, bottom.a, t), mix(top.d, top.a, t), 0.14, seam)
  parts.trim.bar(bottom.d, bottom.a, 0.14, seam)
  parts.trim.bar(top.d, top.a, 0.14, seam)
  // Its one window is a triangle.
  const pane = [
    corner(2.6, 13.7, v1 + 0.04),
    corner(5.6, 13.5, v1 + 0.04),
    corner(5.6, 10.9, v1 + 0.04),
  ]
  both(pane, tint('#2b3a48'), parts.glass)
  pane.forEach((point, index) =>
    parts.trim.bar(point, pane[(index + 1) % 3], 0.12, tint('#6a4b38')),
  )
  parts.trim.bar(
    corner(4.4, 13.6, v1 + 0.05),
    corner(4.4, 12, v1 + 0.05),
    0.07,
    tint('#6a4b38'),
  )

  // Three landings and the flights between them, wrapped round the tower.
  const out = 1.5
  const [t0, t1] = [6.3, long - 0.2]
  for (let level = 0; level < 3; level++) {
    const y = 3 * level
    const next = y + 2.8
    const steps = 14
    for (let i = 0; i < steps; i++) {
      const u = 2.4 + ((t0 - 2.4) * i) / steps
      ground.box(
        parts.trim,
        [u + 0.14, y + ((i + 1) * 2.8) / steps - 0.05, out * 0.55],
        [0.3, 0.05, 1.05],
        shade(STEEL, 1.3),
      )
    }
    for (const v of [0.05, out * 0.55 + 0.55]) {
      parts.trim.bar(corner(2.4, y, v), corner(t0, next, v), 0.16, STEEL)
      railing(parts.trim, [corner(2.4, y, v), corner(t0, next, v)])
    }
    ground.box(
      parts.trim,
      [(t0 + t1) / 2 + 0.6, next - 0.12, out * 0.5 - 0.1],
      [t1 - t0 + 1.3, 0.14, out + 0.3],
      shade(STEEL, 1.15),
    )
    ground.box(
      parts.trim,
      [t1 + 0.7, next - 0.12, wide / 2 + 0.6],
      [1.4, 0.14, -wide + 1.4],
      shade(STEEL, 1.15),
    )
    railing(parts.trim, [
      corner(t0, next, out),
      corner(t1 + 1.35, next, out),
      corner(t1 + 1.35, next, wide),
    ])
    if (level < 2)
      railing(parts.trim, [corner(2.4, next, out), corner(t0, next, out)])
    // The way back along the wall to the foot of the next flight.
    if (level < 2)
      ground.box(
        parts.trim,
        [(2.2 + t0) / 2, next - 0.12, out + 0.55],
        [t0 - 1.2, 0.12, 1],
        shade(STEEL, 1.15),
      )
  }
  toySoldier(parts, house)
}

/** Thin stems that wander upwards, with fewer leaves the higher they get. */
function creeper(parts: Parts, wall: Wall, side: number) {
  const stems = Math.round(wall.length * 1.9)
  for (let stem = 0; stem < stems; stem++) {
    const own = (salt: number) => chance(stem + side * 31, salt, 4)
    const height = 2.2 + own(1) ** 1.6 * 6.4
    const foot = ((stem + 0.2 + own(2) * 0.6) / stems) * wall.length
    const at = (y: number) =>
      foot +
      Math.sin(y * 0.9 + own(3) * 9) * 0.32 +
      Math.sin(y * 2.7 + own(4) * 9) * 0.1
    for (let y = 0; y < height; y += 0.45)
      parts.trim.bar(
        wall.at(at(y), y, 0.05),
        wall.at(at(y + 0.45), y + 0.45, 0.05),
        0.02,
        tint('#5a3a30'),
      )
    for (let i = 0; i < height * 13; i++) {
      const pick = (salt: number) => chance(i, stem + side * 17, salt)
      const y = pick(1) ** 1.25 * height
      const s = at(y) + (pick(2) - 0.5) * (0.85 - (y / height) * 0.45)
      if (s < 0.1 || s > wall.length - 0.1) continue
      const size = 0.15 + pick(3) * 0.17
      const angle = pick(4) * Math.PI * 2
      const corners = [0, 1, 2, 3].map((corner): Vec => {
        const way = angle - (corner * Math.PI) / 2
        return wall.at(
          s + Math.cos(way) * size,
          Math.max(0.02, y + Math.sin(way) * size),
          0.07 + pick(5) * 0.08 + (corner % 2) * 0.07,
        )
      })
      parts.creeper.face(
        corners,
        tint(
          ['#9c3a30', '#a8503a', '#7a2c26', '#74683c', '#8c4434'][
            Math.floor(pick(6) * 5)
          ],
        ),
        (_, corner) => [
          corner === 0 || corner === 3 ? 0 : 1,
          corner < 2 ? 0 : 1,
        ],
      )
    }
  }
}

/** The gable that the wooden man hangs on, and the spot behind him. */
const soldierWall = (house: Building) =>
  walls(house.ring).reduce((best, one) => {
    const facing = (each: Wall) => -each.nx * Math.min(1, each.length / 6)
    return facing(one) > facing(best) ? one : best
  })
const manAt = (wall: Wall): Point => {
  const [x, , z] = wall.at(wall.length * 0.68, 0)
  return [x, z]
}

/** The jointed wooden man on the wall, between SPIEL and MUSEUM. */
function toySoldier(parts: Parts, house: Building) {
  const wall = soldierWall(house)
  const s = wall.length * 0.68
  const y = 3.7
  const red = tint('#c4492f')
  const black = tint('#1d1b1a')
  const skin = tint('#d9a07c')
  const limb = (
    a: readonly [number, number],
    b: readonly [number, number],
    width: number,
    paint: Tint,
  ) =>
    parts.trim.bar(
      wall.at(s + a[0], y + a[1], 0.16),
      wall.at(s + b[0], y + b[1], 0.16),
      width,
      paint,
    )
  limb([0, 0.85], [0, 1.6], 0.42, red)
  for (const side of [-1, 1]) {
    limb([side * 0.15, 1.55], [side * 0.62, 1.7], 0.15, red)
    limb([side * 0.62, 1.7], [side * 0.92, 1.98], 0.13, red)
    limb([side * 0.92, 1.98], [side * 1.0, 2.08], 0.13, skin)
    limb([side * 0.12, 0.9], [side * 0.5, 0.5], 0.18, red)
    limb([side * 0.5, 0.5], [side * 0.38, 0.12], 0.16, red)
    limb([side * 0.38, 0.12], [side * 0.36, -0.15], 0.18, black)
    limb([side * 0.36, -0.15], [side * 0.56, -0.17], 0.13, black)
  }
  limb([0, 1.65], [0, 1.95], 0.26, skin)
  limb([0, 1.95], [0, 2.32], 0.3, black)
  for (const button of [1.05, 1.25, 1.45])
    limb([-0.12, button], [0.12, button], 0.06, tint('#e3c46a'))
}

/** An opening with a round top and a white surround, as on the station. */
function arched(
  parts: Parts,
  wall: Wall,
  middle: number,
  sill: number,
  [width, height]: readonly [number, number],
  door = false,
) {
  const { detail: trim } = parts
  const spring = sill + height - width / 2
  const arch = (r: number, base: number) => {
    const points: Array<readonly [number, number]> = [[middle - r, base]]
    for (let i = 0; i <= 14; i++) {
      const angle = Math.PI - (Math.PI * i) / 14
      points.push([middle + Math.cos(angle) * r, spring + Math.sin(angle) * r])
    }
    points.push([middle + r, base])
    return points
  }
  const inner = arch(width / 2, sill)
  const outer = arch(width / 2 + 0.17, sill)
  const deep = 0.075
  inner.slice(1).forEach((point, index) => {
    const from = inner[index]
    const [outFrom, outTo] = [outer[index], outer[index + 1]]
    wall.shape(trim, [from, outFrom, outTo, point], WHITE, { out: deep })
    const centre = [(from[0] + point[0]) / 2, (from[1] + point[1]) / 2]
    const [ds, dy] = [middle - centre[0], Math.min(0, spring - centre[1])]
    for (const [a, b, way] of [
      [from, point, 1],
      [outFrom, outTo, -1],
    ] as const)
      trim.facing(
        wall.way(ds * way, dy * way, 0),
        [
          wall.at(...a, 0),
          wall.at(...a, deep),
          wall.at(...b, deep),
          wall.at(...b, 0),
        ],
        shade(WHITE, 0.85),
      )
  })
  // The stone at the top, those where the arch starts, and the sill.
  const top = sill + height
  wall.slab(
    trim,
    [middle - 0.1, middle + 0.1],
    [top - 0.02, top + 0.26],
    WHITE,
    {
      deep: 0.12,
    },
  )
  for (const side of [-1, 1]) {
    const s = middle + side * (width / 2 + 0.09)
    wall.slab(
      trim,
      [s - 0.13, s + 0.13],
      [spring - 0.09, spring + 0.05],
      WHITE,
      {
        deep: 0.11,
      },
    )
  }
  if (!door)
    wall.slab(
      trim,
      [middle - width / 2 - 0.24, middle + width / 2 + 0.24],
      [sill - 0.13, sill],
      shade(WHITE, 0.92),
      { deep: 0.15 },
    )
  const seed = chance(wall.from[0] + middle, wall.from[1] + sill)
  shapedPane(parts, wall, inner, 'room', seed, 0.012)
  const bar = (a: number, b: number, c: number, d: number) =>
    wall.slab(trim, [a, b], [c, d], WHITE, { back: 0.012, deep: 0.035 })
  const half = width / 2
  bar(middle - 0.035, middle + 0.035, sill, spring)
  bar(middle - half, middle + half, spring - 0.05, spring + 0.03)
  for (const s of [middle - half, middle + half - 0.06])
    bar(s, s + 0.06, sill, spring)
  bar(middle - half, middle + half, sill, sill + 0.07)
  for (const angle of [0.25, 0.5, 0.75].map((turn) => turn * Math.PI))
    trim.bar(
      wall.at(middle, spring, 0.03),
      wall.at(
        middle + Math.cos(angle) * half,
        spring + Math.sin(angle) * half,
        0.03,
      ),
      0.032,
      WHITE,
    )
  if (door)
    for (const side of [-1, 1]) {
      const s = middle + side * width * 0.25
      wall.slab(
        trim,
        [s - width * 0.22, s + width * 0.22],
        [sill, sill + 0.95],
        tint('#cfccc0'),
        { back: 0.012, deep: 0.03 },
      )
    }
  else {
    const rail = sill + (spring - sill) * 0.5
    bar(middle - half, middle + half, rail - 0.02, rail + 0.02)
  }
}

function roundWindow(
  parts: Parts,
  wall: Wall,
  s: number,
  y: number,
  radius: number,
) {
  const ring = (r: number) =>
    Array.from({ length: 20 }, (_, index): readonly [number, number] => {
      const angle = Math.PI - (index / 20) * Math.PI * 2
      return [s + Math.cos(angle) * r, y + Math.sin(angle) * r]
    })
  wall.shape(parts.trim, ring(radius + 0.14), WHITE, { out: 0.05 })
  shapedPane(parts, wall, ring(radius), 'room', 0.6, 0.07)
}

/** Soltau (Han): yellow render, ochre bands, slate roofs, round arches. */
function station(parts: Parts) {
  const yellow = tint('#eddca0')
  const ochre = tint('#d8bd74')
  const slate = tint('#6a6462')
  // u runs east along the building, v towards the tracks.
  const site = new Frame([-616, 229.5], [-555.1, 245.7])
  type Wing = {
    u: readonly [number, number]
    v: readonly [number, number]
    eave: number
    crossed?: boolean
    rows: ReadonlyArray<{
      sill: number
      size: readonly [number, number]
      doors?: ReadonlyArray<number>
    }>
    bays: number
  }
  const wingsOf: Array<Wing> = [
    {
      u: [0, 9.6],
      v: [-0.2, 9.4],
      eave: 4.7,
      crossed: true,
      bays: 2,
      rows: [{ sill: 0.4, size: [1.25, 2.6], doors: [0] }],
    },
    {
      u: [9.6, 32.6],
      v: [0.9, 8.6],
      eave: 4.5,
      bays: 6,
      rows: [{ sill: 0.5, size: [1.2, 2.5], doors: [3] }],
    },
    {
      u: [32.6, 42.6],
      v: [0.4, 9.9],
      eave: 5.9,
      bays: 3,
      rows: [
        { sill: 0.5, size: [1.15, 2.4], doors: [0] },
        { sill: 4.3, size: [1, 1.1] },
      ],
    },
    {
      u: [42.6, 53.2],
      v: [-0.9, 12.6],
      eave: 8.4,
      crossed: true,
      bays: 3,
      rows: [
        { sill: 0.5, size: [1.15, 2.5] },
        { sill: 4.9, size: [1.05, 2.1] },
      ],
    },
    {
      u: [53.2, 63],
      v: [0.3, 11.6],
      eave: 8,
      bays: 3,
      rows: [
        { sill: 0.5, size: [1.15, 2.5] },
        { sill: 4.9, size: [1.05, 2.1] },
      ],
    },
  ]
  wingsOf.forEach(({ u, v, eave, crossed, rows, bays }) => {
    const ring = rectangle(site, u, v)
    const sideways = crossed
      ? u[1] - u[0] > v[1] - v[0]
      : u[1] - u[0] < v[1] - v[0]
    walls(ring).forEach((wall, side) => {
      const gable = crossed ? side % 2 === 0 : side % 2 === 1
      under(parts, gable ? Infinity : eave, () =>
        wall.panel(parts.plaster, [0, wall.length], [0, eave], yellow, {
          tile: TILE.plaster,
        }),
      )
      const band = (y0: number, y1: number, paint: Tint, deep: number) =>
        wall.slab(parts.trim, [0, wall.length], [y0, y1], paint, { deep })
      band(0, 0.42, tint('#8d8778'), 0.05)
      if (!gable) {
        band(eave - 0.34, eave - 0.16, ochre, 0.05)
        band(eave - 0.16, eave, shade(yellow, 1.1), 0.12)
      }
      if (eave > 7) {
        band(4.08, 4.22, ochre, 0.05)
        band(4.22, 4.3, shade(yellow, 1.1), 0.1)
      }
      const count = side % 2 ? Math.max(2, Math.round(wall.length / 4)) : bays
      for (const s of [0.24, wall.length - 0.24])
        wall.slab(parts.trim, [s - 0.24, s + 0.24], [0.42, eave], ochre, {
          deep: 0.045,
        })
      for (const row of rows)
        for (let i = 0; i < count; i++)
          arched(
            parts,
            wall,
            (wall.length * (i + 0.5)) / count,
            row.sill,
            row.size,
            side % 2 === 0 && row.doors?.includes(i),
          )
    })
    cover(parts, ring, {
      eave,
      pitch: 0.5,
      hip: Infinity,
      sideways,
      overhang: 0.75,
      paint: slate,
      gable: { into: parts.plaster, paint: yellow, tile: TILE.plaster },
      detail: true,
      edge: tint('#7b6a58'),
      blind: true,
      rafters: true,
      free: (x, z) =>
        !wingsOf.some((other) => {
          if (other.u === u) return false
          return contains(rectangle(site, other.u, other.v), x, z)
        }),
    })
    if (crossed)
      for (const side of [0, 2]) {
        const wall = walls(ring)[side]
        const middle = wall.length / 2
        if (eave > 7)
          for (const off of [-0.95, 0, 0.95])
            arched(parts, wall, middle + off, eave + 0.35, [
              0.6,
              off ? 1.05 : 1.35,
            ])
        else roundWindow(parts, wall, middle, eave + 0.85, 0.42)
      }
  })
  for (const [u, y] of [
    [14, 6.2],
    [33.5, 8.2],
    [41.5, 8.2],
    [50, 11.2],
    [57, 10.7],
  ] as const)
    chimney(parts, site.at(u, 5), site.turn, y, tint('#ffd9c4'))

  // The platforms, their shelters and the station sign.
  // Level with the rails, or everybody would wade through it.
  const slab = tint('#8f8c86')
  const top = 0.05
  const platform = (
    u: readonly [number, number],
    v: readonly [number, number],
  ) => {
    site.box(
      parts.trim,
      [(u[0] + u[1]) / 2, 0, (v[0] + v[1]) / 2],
      [u[1] - u[0], top, v[1] - v[0]],
      slab,
    )
    for (const edge of [v[0] + 0.7, v[1] - 0.7])
      site.box(
        parts.trim,
        [(u[0] + u[1]) / 2, top, edge],
        [u[1] - u[0], 0.012, 0.14],
        tint('#e8e6de'),
      )
  }
  platform([-70, 130], [33.2, 41.2])
  for (const u of [44, 58]) {
    for (const [du, dv] of [
      [-2.4, -0.8],
      [2.4, -0.8],
      [-2.4, 0.8],
      [2.4, 0.8],
    ] as const)
      site.box(
        parts.trim,
        [u + du, 0, 15.6 + dv],
        [0.09, 2.5, 0.09],
        tint('#5f6b69'),
      )
    site.box(parts.trim, [u, 2.5, 15.6], [5.6, 0.1, 2.2], tint('#5f6b69'))
    for (const y of [0.5, 1.5])
      site.box(parts.glass, [u, y, 14.8], [4.7, 0.9, 0.03], tint('#5d6f72'))
    site.box(parts.trim, [u, 0.45, 15.3], [3.6, 0.06, 0.45], tint('#4a4f52'))
  }
  for (const u of [20, 51]) {
    for (const du of [-1, 1])
      site.box(parts.trim, [u + du, 0, 18], [0.08, 2.9, 0.08], tint('#8d9294'))
  }
}

/** The front looks north over the car park. */
const storeFront = () => new Frame([-304.1, 232], [-377.2, 223.4])
/** Under its canopy, and on two posts by the parked cars. */
const POSTS = [
  [13, 9.5],
  [40, 9.5],
] as const
export const storeLamps = (): Array<Vec> => {
  const front = storeFront()
  return [front.up(26.5, 4.2, 4), ...POSTS.map(([u, v]) => front.up(u, 4.9, v))]
}

/** The supermarket on Walsroder Straße: brick, red tiles and a steel gate. */
function supermarket(parts: Parts, store: Building) {
  const red = tint('#eab8a6')
  const brick = tint('#ffd6c4')
  const dark = tint('#34383c')
  const eave = 4.5
  walls(store.ring).forEach((wall) => {
    wall.panel(parts.brick, [0, wall.length], [0, eave], brick, {
      tile: TILE.brick,
    })
    if (wall.length < 8) return
    const count = Math.floor(wall.length / 6)
    for (let i = 0; i < count; i++) {
      const s = (wall.length * (i + 0.5)) / count
      const hole = { s0: s - 1, s1: s + 1, y0: 1.9, y1: 3.1 }
      surfaceWindow(parts, wall, hole, dark, i / count)
    }
  })
  // A band of red roof runs round the hall and hides the flat middle.
  const inner = (point: Point, index: number, by: number): Point => {
    const ring = store.ring
    const a = new Wall(ring[(index + ring.length - 1) % ring.length], point)
    const b = new Wall(point, ring[(index + 1) % ring.length])
    const nx = a.nx + b.nx
    const nz = a.nz + b.nz
    const share = by / Math.max(0.5, (nx * nx + nz * nz) / 2)
    return [point[0] - nx * share, point[1] - nz * share]
  }
  const rise = 3.4
  store.ring.forEach((point, index) => {
    const next = store.ring[(index + 1) % store.ring.length]
    const wall = new Wall(point, next)
    const [a, b] = [
      inner(point, index, -0.5),
      inner(next, (index + 1) % store.ring.length, -0.5),
    ]
    const [c, d] = [
      inner(next, (index + 1) % store.ring.length, 4.6),
      inner(point, index, 4.6),
    ]
    parts.roof.plate(
      [
        [a[0], eave - 0.2, a[1]],
        [b[0], eave - 0.2, b[1]],
        [c[0], eave + rise, c[1]],
        [d[0], eave + rise, d[1]],
      ],
      red,
      ([x, y, z]) => [
        ((x - point[0]) * -wall.nz + (z - point[1]) * wall.nx) / 2.6,
        ((y - eave) * 1.8) / 2.6,
      ],
    )
    wall.block(
      parts.trim,
      wall.length / 2,
      eave - 0.35,
      [wall.length + 0.8, 0.16, 0.14],
      dark,
      0.45,
    )
  })
  parts.trim.plate(
    store.ring.map((point, index): Vec => {
      const [x, z] = inner(point, index, 4.6)
      return [x, eave + rise - 0.15, z]
    }),
    tint('#c9c8c3'),
    () => [0, 0],
  )

  // u runs from left to right for somebody walking up to the door, v out
  // towards them.
  const front = storeFront()
  for (const [u, v] of POSTS) {
    front.box(parts.trim, [u, 0, v], [0.14, 5.1, 0.14], dark)
    front.box(parts.trim, [u, 5.1, v], [0.9, 0.08, 0.34], dark)
    front.box(parts.glass, [u, 5.02, v], [0.8, 0.07, 0.28], LAMP_GLASS)
  }
  front.box(parts.glass, [26.5, 4.5, 4], [3.2, 0.07, 0.3], LAMP_GLASS)
  const pavilion = (from: number, to: number) => {
    const ring = rectangle(front, [from, to], [-6, 2.6])
    walls(ring).forEach((wall) =>
      wall.panel(parts.brick, [0, wall.length], [0, eave], brick, {
        tile: TILE.brick,
      }),
    )
    cover(parts, ring, {
      eave,
      pitch: 0.95,
      hip: Infinity,
      sideways: to - from > 8.6,
      overhang: 0.35,
      paint: red,
      gable: { into: parts.brick, paint: brick, tile: TILE.brick },
      detail: true,
    })
    const face = walls(ring)[2]
    const middle = face.length / 2
    face.panel(parts.trim, [middle - 0.55, middle + 0.55], [5.2, 6.5], dark, {
      out: 0.05,
    })
    for (let y = 5.3; y < 6.45; y += 0.16)
      face.panel(
        parts.trim,
        [middle - 0.48, middle + 0.48],
        [y, y + 0.05],
        shade(dark, 1.8),
        { out: 0.06 },
      )
    for (const s of [middle - 2.1, middle, middle + 2.1])
      fill(
        parts,
        new Wall(
          [face.from[0] + face.nx * 0.16, face.from[1] + face.nz * 0.16],
          [face.to[0] + face.nx * 0.16, face.to[1] + face.nz * 0.16],
        ),
        { s0: s - 0.8, s1: s + 0.8, y0: 0.55, y1: 3.75, kind: 'shop' },
        { frame: dark, wall: brick, around: 'brick' },
        0.2,
      )
  }
  pavilion(12, 20.4)
  pavilion(32.6, 41)
  // Glass doors, set back in a dark porch.
  front.box(parts.trim, [26.5, 0, 0.3], [12.2, 4.6, 0.5], dark)
  const doors = new Wall(front.at(29.2, 0.6), front.at(23.8, 0.6))
  pane(parts, doors, [0, doors.length], [0.05, 2.85], 'shop', 0.31, 0.02)
  for (const u of [23.8, 25.6, 26.5, 27.4, 29.2])
    front.box(parts.trim, [u, 0, 0.7], [0.09, 2.9, 0.09], shade(dark, 0.7))
  front.box(parts.trim, [26.5, 2.85, 0.7], [5.6, 0.3, 0.12], tint('#c4161c'))
  // The canopy, and the tall steel gate that carries the name.
  for (let u = 21.6; u <= 31.5; u += 0.75)
    parts.trim.bar(front.up(u, 4.7, 0.5), front.up(u, 4.7, 7.4), 0.12, dark)
  for (const v of [0.6, 4, 7.4])
    parts.trim.bar(front.up(21, 4.86, v), front.up(32, 4.86, v), 0.2, dark)
  for (const u of [21, 32])
    front.box(parts.trim, [u, 0, 7.6], [0.34, 9.4, 0.34], dark)
  for (const y of [5.3, 8.5, 9.2])
    parts.trim.bar(front.up(21, y, 7.6), front.up(32, y, 7.6), 0.26, dark)
  for (let u = 21.5; u < 32; u += 0.5)
    parts.trim.bar(
      front.up(u, 5.3, 7.6),
      front.up(u, 8.5, 7.6),
      0.025,
      shade(dark, 1.7),
    )
  for (let y = 5.6; y < 8.5; y += 0.4)
    parts.trim.bar(
      front.up(21, y, 7.6),
      front.up(32, y, 7.6),
      0.025,
      shade(dark, 1.7),
    )
}

/** Where lettering hangs, for the text meshes in scene.tsx. */
export type Lettering = {
  text: 'museum-top' | 'museum' | 'market' | 'station'
  at: Vec
  turn: number
  size: readonly [number, number]
}
export function letterings(museum: Building | undefined): Array<Lettering> {
  const front = storeFront()
  const site = new Frame([-616, 229.5], [-555.1, 245.7])
  const signs: Array<Lettering> = [
    {
      text: 'market',
      at: front.up(26.5, 6.9, 7.85),
      turn: front.turn,
      size: [9, 2.6],
    },
    {
      text: 'station',
      at: site.up(20, 2.5, 18.08),
      turn: site.turn,
      size: [2.4, 0.6],
    },
    {
      text: 'station',
      at: site.up(51, 2.5, 18.08),
      turn: site.turn,
      size: [2.4, 0.6],
    },
  ]
  if (museum) {
    const wall = soldierWall(museum)
    const s = wall.length * 0.68
    signs.push(
      {
        text: 'museum-top',
        at: wall.at(s, 6.15, 0.1),
        turn: wall.turn,
        size: [2.4, 0.6],
      },
      {
        text: 'museum',
        at: wall.at(s, 3.38, 0.1),
        turn: wall.turn,
        size: [2.4, 0.5],
      },
    )
  }
  return signs
}

const at = (town: Town, x: number, z: number) => town.inBuilding(x, z)

/** Builds the landmarks and returns the outlines they replace. */
export function buildLandmarks(parts: Parts, town: Town) {
  const done = new Set<Building>()
  const museum = at(town, -90, -144)
  const tower = at(town, -103, -152)
  const store = at(town, -335, 255)
  const hall = at(town, -575, 246)
  const gable = at(town, -98, -127)
  if (museum) {
    toyMuseum(parts, town, museum)
    done.add(museum)
  }
  if (tower) done.add(tower)
  if (store) {
    supermarket(parts, store)
    done.add(store)
  }
  if (hall) {
    station(parts)
    done.add(hall)
  }
  if (gable) {
    // The black timbered house with the long tiled roof next to the museum.
    build(parts, town, gable, 'street', {
      wall: 'timber',
      paint: tint('#ffd9c2'),
      beams: tint('#2e2723'),
      gable: tint('#3a3230'),
      floors: 1,
      pitch: 1.25,
      shop: false,
      roofPaint: tint('#e8bda6'),
    })
    done.add(gable)
  }
  // The roofs over the platforms stand on posts.
  for (const shelter of town.buildings.filter(({ open }) => open)) {
    done.add(shelter)
    const { ring } = shelter
    const grey = tint('#c3c5c4')
    const roof = (y: number) => ring.map(([x, z]): Vec => [x, y, z])
    parts.trim.plate(roof(3.75), shade(grey, 0.8), () => [0, 0])
    parts.trim.face(roof(3.5), shade(grey, 0.9))
    walls(ring).forEach((wall) => {
      wall.panel(parts.trim, [0, wall.length], [3.45, 3.8], grey)
      if (wall.length < 9) return
      for (let s = 1.5; s < wall.length; s += 5.5)
        wall.block(parts.trim, s, 0, [0.14, 3.5, 0.14], tint('#4d5b63'), -1.3)
    })
  }
  return { done, museum }
}
