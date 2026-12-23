import { shade, tint } from './builder'
import type { Builder, Tint, Vec } from './builder'
import { Wall, build, cover, fill, surfaceWindow } from './houses'
import type { Parts } from './houses'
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
  const green = tint('#1f6f4e')
  const trimWhite = tint('#d9dad2')
  build(parts, town, house, 'street', {
    wall: 'plaster',
    paint: green,
    frame: trimWhite,
    floors: 2,
    pitch: 0.8,
    shop: false,
    roofPaint: tint('#c79a86'),
  })
  // The green wall between the house and the street is all upright boards.
  walls(house.ring).forEach((wall) => {
    if (wall.length < 3) return
    for (let s = 0.11; s < wall.length; s += 0.22)
      wall.panel(
        parts.trim,
        [s - 0.012, s + 0.012],
        [0.3, 6.1],
        shade(green, 0.55),
        { out: 0.012 },
      )
    wall.panel(parts.trim, [0, wall.length], [3.05, 3.25], shade(green, 1.5), {
      out: 0.05,
    })
    for (const s of [0.16, wall.length - 0.16])
      wall.panel(parts.trim, [s - 0.16, s + 0.16], [0, 6.2], tint('#9aa3a5'), {
        out: 0.06,
      })
  })

  const ground = new Frame([-102.7, -158], [-108.3, -147.4])
  const long = 12
  // Local v grows towards the north-west, away from the green house.
  const wide = -6.6
  const block = (u: readonly [number, number], v: readonly [number, number]) =>
    rectangle(ground, u, v)
  // Rough concrete with red creeper climbing up.
  const tower = block([6.3, long - 0.2], [wide + 0.5, -0.4])
  const concrete = tint('#a9a9a4')
  walls(tower).forEach((wall, side) => {
    wall.panel(parts.plaster, [0, wall.length], [0, 9], concrete, { tile: 2.5 })
    for (let i = 0; i < 520; i++) {
      const s = ((i * 0.6180339) % 1) * wall.length
      const y = ((i * 0.7548776 + side * 0.31) % 1) ** 1.3 * 8.4
      if (Math.sin(s * 1.3 + side) + Math.sin(y * 0.7 + s) < -0.35) continue
      const size = 0.32 + ((i * 0.417) % 1) * 0.3
      const angle = i * 2.4
      const corners = [0, 1, 2, 3].map((corner): Vec => {
        const way = angle - (corner * Math.PI) / 2
        return wall.at(
          s + Math.cos(way) * size,
          Math.max(0.02, y + Math.sin(way) * size),
          0.03 + (i % 7) * 0.012 + (corner % 2) * 0.09,
        )
      })
      parts.creeper.face(
        corners,
        tint(['#b8342c', '#c94a33', '#8f2822', '#7d7440'][i % 4]),
        (_, corner) => [
          corner === 0 || corner === 3 ? 0 : 1,
          corner < 2 ? 0 : 1,
        ],
      )
    }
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
  both([bottom.a, bottom.b, top.b, top.a], yellow)
  both([bottom.c, bottom.d, top.d, top.c], yellow)
  both([bottom.b, bottom.c, top.c, top.b], yellow)
  both([bottom.a, bottom.b, bottom.c, bottom.d], shade(yellow, 0.5))
  both([top.a, top.b, top.c, top.d], tint('#8f8f8a'))
  both([bottom.d, bottom.a, top.a, top.d], tint('#26323a'), parts.glass)
  const mix = (a: Vec, b: Vec, t: number): Vec => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
  const seam = shade(yellow, 0.62)
  for (const [from, to, topFrom, topTo] of [
    [bottom.a, bottom.b, top.a, top.b],
    [bottom.d, bottom.c, top.d, top.c],
  ])
    for (let i = 0; i <= 8; i++)
      parts.trim.bar(
        mix(from, topFrom, i / 8),
        mix(to, topTo, i / 8),
        i % 8 ? 0.03 : 0.12,
        seam,
      )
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

/** The jointed wooden man on the wall, between SPIEL and MUSEUM. */
function toySoldier(parts: Parts, house: Building) {
  const wall = walls(house.ring).reduce((best, one) => {
    const facing = (each: Wall) => -each.nx * Math.min(1, each.length / 6)
    return facing(one) > facing(best) ? one : best
  })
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
  const arch = (
    grow: number,
    base: number,
  ): Array<readonly [number, number]> => {
    const r = width / 2 + grow
    const spring = sill + height - width / 2
    const points: Array<readonly [number, number]> = [[middle - r, base]]
    for (let i = 0; i <= 10; i++) {
      const angle = Math.PI - (Math.PI * i) / 10
      points.push([middle + Math.cos(angle) * r, spring + Math.sin(angle) * r])
    }
    points.push([middle + r, base])
    return points
  }
  wall.shape(parts.trim, arch(0.16, sill - (door ? 0 : 0.12)), WHITE, {
    out: 0.05,
  })
  wall.shape(
    door ? parts.trim : parts.glass,
    arch(0, sill),
    door ? tint('#d9d6cc') : tint('#20292e'),
    { out: 0.07 },
  )
  if (door)
    for (const side of [-1, 1])
      wall.panel(
        parts.glass,
        [
          middle + side * width * 0.24 - width * 0.17,
          middle + side * width * 0.24 + width * 0.17,
        ],
        [sill + 0.9, sill + height * 0.72],
        tint('#20292e'),
        { out: 0.085 },
      )
  wall.panel(
    parts.trim,
    [middle - 0.035, middle + 0.035],
    [sill, sill + height - 0.05],
    WHITE,
    { out: 0.09 },
  )
  wall.panel(
    parts.trim,
    [middle - width / 2, middle + width / 2],
    [sill + height - width / 2 - 0.05, sill + height - width / 2 + 0.02],
    WHITE,
    { out: 0.09 },
  )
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
  wall.shape(parts.glass, ring(radius), tint('#2a343a'), { out: 0.07 })
}

/** Soltau (Han): yellow render, ochre bands, slate roofs, round arches. */
function station(parts: Parts) {
  const yellow = tint('#f3e6a9')
  const ochre = tint('#dcb84f')
  const slate = tint('#5a5a5e')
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
    walls(ring).forEach((wall, side) => {
      wall.panel(parts.plaster, [0, wall.length], [0, eave], yellow, {
        tile: 2.5,
      })
      wall.panel(parts.trim, [0, wall.length], [0, 0.4], tint('#8d8778'), {
        out: 0.05,
      })
      wall.panel(
        parts.trim,
        [0, wall.length],
        [eave - 0.42, eave - 0.05],
        ochre,
        { out: 0.05 },
      )
      if (eave > 7)
        wall.panel(parts.trim, [0, wall.length], [4.05, 4.35], ochre, {
          out: 0.05,
        })
      const count = side % 2 ? Math.max(2, Math.round(wall.length / 4)) : bays
      for (let i = 0; i <= count; i++) {
        const s = Math.min(
          wall.length - 0.22,
          Math.max(0.22, (wall.length * i) / count),
        )
        wall.panel(parts.trim, [s - 0.22, s + 0.22], [0.4, eave], ochre, {
          out: 0.04,
        })
      }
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
      pitch: 0.46,
      hip: Infinity,
      sideways: crossed ? u[1] - u[0] > v[1] - v[0] : u[1] - u[0] < v[1] - v[0],
      overhang: 0.6,
      paint: slate,
      gable: { into: parts.plaster, paint: yellow, tile: 2.5 },
      detail: true,
    })
    if (crossed)
      for (const side of [0, 2]) {
        const wall = walls(ring)[side]
        roundWindow(parts, wall, wall.length / 2, eave + 0.75, 0.42)
      }
  })
  for (const [u, y] of [
    [33.5, 8.2],
    [41.5, 8.6],
    [50, 11],
    [57, 10.6],
  ] as const)
    site.box(parts.brick, [u, y - 2.4, 5], [0.7, 3.4, 0.7], tint('#d8b6a6'))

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

/** The supermarket on Walsroder Straße: brick, red tiles and a steel gate. */
function supermarket(parts: Parts, store: Building) {
  const red = tint('#ff8f80')
  const brick = tint('#f5cfc2')
  const dark = tint('#34383c')
  const eave = 4.5
  walls(store.ring).forEach((wall) => {
    wall.panel(parts.brick, [0, wall.length], [0, eave], brick)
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

  // The front looks north over the car park. u runs from left to right for
  // somebody walking up to the door, v out towards them.
  const front = new Frame([-304.1, 232], [-377.2, 223.4])
  const pavilion = (from: number, to: number) => {
    const ring = rectangle(front, [from, to], [-6, 2.6])
    walls(ring).forEach((wall) =>
      wall.panel(parts.brick, [0, wall.length], [0, eave], brick),
    )
    cover(parts, ring, {
      eave,
      pitch: 0.95,
      hip: Infinity,
      sideways: to - from > 8.6,
      overhang: 0.35,
      paint: red,
      gable: { into: parts.brick, paint: brick, tile: 1 },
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
        { s0: s - 0.8, s1: s + 0.8, y0: 0.9, y1: 3, kind: 'shop' },
        dark,
        brick,
        0.2,
      )
  }
  pavilion(12, 20.4)
  pavilion(32.6, 41)
  // Glass doors, set back in a dark porch.
  front.box(parts.trim, [26.5, 0, 0.3], [12.2, 4.6, 0.5], dark)
  front.box(parts.glass, [26.5, 0.05, 0.62], [5.4, 2.8, 0.1], tint('#46525a'))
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
  const front = new Frame([-304.1, 232], [-377.2, 223.4])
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
    const wall = walls(museum.ring).reduce((best, one) =>
      -one.nx * Math.min(1, one.length / 6) >
      -best.nx * Math.min(1, best.length / 6)
        ? one
        : best,
    )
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
      paint: tint('#c98d74'),
      beams: tint('#1d1917'),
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
