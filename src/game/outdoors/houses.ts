import { Builder, shade, tint } from './builder'
import type { Tint, Vec } from './builder'
import { GRANDMAS, LIVING_ROOM } from './places'
import { chance } from './town'
import type { Building, Point, Town } from './town'

/** One mesh per material, so a whole quarter is a handful of draw calls. */
export type Parts = {
  brick: Builder
  plaster: Builder
  roof: Builder
  trim: Builder
  glass: Builder
  signs: Builder
  creeper: Builder
}
export const newParts = (): Parts => ({
  brick: new Builder(),
  plaster: new Builder(),
  roof: new Builder(),
  trim: new Builder(),
  glass: new Builder(),
  signs: new Builder(),
  creeper: new Builder(),
})

/** Metres that one repeat of each scan covers. */
const BRICK = 1
const PLASTER = 2.5
const TILES = 2.6

const list = (...colors: Array<string>) => colors.map((hex) => tint(hex))
const PLASTERS = list(
  '#f3eee2',
  '#efe6cf',
  '#e9dcb8',
  '#f6f3ec',
  '#e2d9c8',
  '#d9c7a4',
  '#e8d3c0',
  '#d5dad3',
)
const BRICKS = list('#ffffff', '#ffe9dc', '#e2cfc6', '#ffd9c2', '#d8c0b8')
const ROOFS = list(
  '#ffffff',
  '#f4dfd2',
  '#ffe6d6',
  '#e8c6b4',
  '#c9a596',
  '#8d7468',
  '#5d626b',
)
const TIMBER = list('#3a2a20', '#2c211b', '#4b3426')
const FRAMES = list('#f4f2ec', '#f4f2ec', '#e9e6dd', '#5a4030', '#3f5248')
export const WHITE = tint('#f1eee6')
const CURTAIN = tint('#cfc9ba')
const PANES = list('#1b2328', '#20292e', '#2a3236', '#161c20')
const FLAT_ROOF = list('#8d8c88', '#a3a19b', '#77777a', '#b7b4ac')
const DOORS = list('#5b3a26', '#274a42', '#6d2b22', '#2f3b4c', '#7a6a52')
const GOODS = list(
  '#a4553f',
  '#d9b56a',
  '#5e7f78',
  '#c9c1b0',
  '#7a5a48',
  '#e4dccb',
  '#46586b',
)
const AWNINGS = [
  ['#a5342c', '#f1ece0'],
  ['#2f5a4a', '#f1ece0'],
  ['#c98a2e', '#f4eedf'],
  ['#31506e', '#eef0ee'],
].map(([a, b]) => [tint(a), tint(b)] as const)

export type Look = {
  wall?: 'brick' | 'plaster' | 'timber'
  paint?: Tint
  beams?: Tint
  roofPaint?: Tint
  frame?: Tint
  floors?: number
  pitch?: number
  shop?: boolean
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

/** A wall as a drawing board: metres along it, metres up, metres out of it. */
export class Wall {
  readonly length: number
  readonly nx: number
  readonly nz: number
  private readonly dx: number
  private readonly dz: number
  constructor(
    readonly from: Point,
    readonly to: Point,
    readonly base = 0,
  ) {
    const dx = to[0] - from[0]
    const dz = to[1] - from[1]
    this.length = Math.hypot(dx, dz)
    this.dx = dx / (this.length || 1)
    this.dz = dz / (this.length || 1)
    this.nx = this.dz
    this.nz = -this.dx
  }
  at(along: number, up: number, out = 0): Vec {
    return [
      this.from[0] + this.dx * along + this.nx * out,
      this.base + up,
      this.from[1] + this.dz * along + this.nz * out,
    ]
  }
  /** Turns the front of a box or model to face out of the wall. */
  get turn() {
    return Math.atan2(this.nx, this.nz)
  }
  /** A rectangle on the wall, its scan in metres. */
  panel(
    into: Builder,
    [s0, s1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    paint: Tint,
    { out = 0, tile = 1 }: { out?: number; tile?: number } = {},
  ) {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return
    const uv = [
      [s0, y0],
      [s0, y1],
      [s1, y1],
      [s1, y0],
    ] as const
    into.face(
      uv.map(([s, y]) => this.at(s, y, out)),
      paint,
      (_, index) => [uv[index][0] / tile, uv[index][1] / tile],
    )
  }
  /** Any flat shape on the wall, given from bottom left and clockwise. */
  shape(
    into: Builder,
    points: ReadonlyArray<readonly [number, number]>,
    paint: Tint,
    { out = 0, tile = 1 }: { out?: number; tile?: number } = {},
  ) {
    into.face(
      points.map(([s, y]) => this.at(s, y, out)),
      paint,
      (_, index) => [points[index][0] / tile, points[index][1] / tile],
    )
  }
  /** A box that sticks out of the wall. */
  block(
    into: Builder,
    along: number,
    up: number,
    [w, h, d]: readonly [number, number, number],
    paint: Tint,
    out = 0,
  ) {
    into.box(this.at(along, up, out + d / 2), [w, h, d], this.turn, paint)
  }
}

type Opening = {
  s0: number
  s1: number
  y0: number
  y1: number
  kind: 'window' | 'shop' | 'door'
}

const DEEP = 0.13

/** Fills a hole in a wall with a frame, panes and a sill. */
export function fill(
  parts: Parts,
  wall: Wall,
  { s0, s1, y0, y1, kind }: Opening,
  frame: Tint,
  reveal: Tint,
  seed: number,
) {
  const inside = shade(reveal, 0.72)
  const edge = (a: Vec, b: Vec, c: Vec, d: Vec) =>
    parts.trim.face([d, c, b, a], inside)
  edge(
    wall.at(s0, y0),
    wall.at(s0, y0, -DEEP),
    wall.at(s0, y1, -DEEP),
    wall.at(s0, y1),
  )
  edge(
    wall.at(s1, y0, -DEEP),
    wall.at(s1, y0),
    wall.at(s1, y1),
    wall.at(s1, y1, -DEEP),
  )
  edge(
    wall.at(s0, y1),
    wall.at(s0, y1, -DEEP),
    wall.at(s1, y1, -DEEP),
    wall.at(s1, y1),
  )
  if (kind === 'door') {
    const paint = DOORS[Math.floor(seed * DOORS.length)]
    const top = Math.min(y1, y0 + 2.15)
    wall.panel(parts.trim, [s0, s1], [y0, top], paint, { out: -DEEP })
    for (const [a, b] of [
      [0.25, 0.95],
      [1.1, 1.95],
    ])
      wall.panel(
        parts.trim,
        [s0 + 0.18, s1 - 0.18],
        [y0 + a, y0 + b],
        shade(paint, 1.35),
        { out: -DEEP + 0.02 },
      )
    wall.panel(parts.glass, [s0, s1], [top, y1], PANES[0], { out: -DEEP })
    wall.block(
      parts.trim,
      s1 - 0.12,
      y0 + 1.02,
      [0.04, 0.16, 0.06],
      WHITE,
      -DEEP,
    )
    wall.block(
      parts.trim,
      (s0 + s1) / 2,
      0,
      [s1 - s0 + 0.4, Math.max(0.12, y0), 0.45],
      tint('#8e8a82'),
    )
    return
  }
  const pane = PANES[Math.floor(seed * 97) % PANES.length]
  wall.panel(parts.glass, [s0, s1], [y0, y1], pane, { out: -DEEP })
  const line = kind === 'shop' ? 0.06 : 0.07
  const bar = (a: number, b: number, c: number, d: number) =>
    wall.panel(parts.trim, [a, b], [c, d], frame, { out: -DEEP + 0.035 })
  bar(s0, s0 + line, y0, y1)
  bar(s1 - line, s1, y0, y1)
  bar(s0 + line, s1 - line, y0, y0 + line)
  bar(s0 + line, s1 - line, y1 - line, y1)
  const middle = (s0 + s1) / 2
  if (kind === 'shop') {
    bar(s0 + line, s1 - line, y1 - 0.62, y1 - 0.56)
    // A lit back wall, and two shelves of things to buy.
    const warm = tint('#d9a765')
    wall.panel(
      parts.trim,
      [s0 + line, s1 - line],
      [y0 + line, y1 - 0.64],
      shade(warm, 0.2),
      { out: -DEEP + 0.008 },
    )
    for (const [up, room] of [
      [y0 + line, 0.72],
      [y0 + 0.98, 0.55],
    ]) {
      wall.panel(
        parts.trim,
        [s0 + line, s1 - line],
        [up, up + 0.035],
        shade(warm, 0.42),
        { out: -DEEP + 0.018 },
      )
      let at = s0 + 0.16
      for (let i = 0; at < s1 - 0.3; i++) {
        const one = chance(at, seed * 50, i)
        const wide = 0.07 + one * 0.16
        if (chance(at, seed * 50, i + 40) > 0.22)
          wall.panel(
            parts.trim,
            [at, Math.min(at + wide, s1 - line)],
            [up + 0.035, up + 0.12 + room * (0.2 + 0.6 * chance(at, up, i))],
            shade(GOODS[Math.floor(one * 97) % GOODS.length], 0.45),
            { out: -DEEP + 0.013 },
          )
        at += wide + 0.03 + one * 0.05
      }
    }
  } else {
    if (s1 - s0 > 0.75)
      bar(middle - 0.045, middle + 0.045, y0 + line, y1 - line)
    if (y1 - y0 > 1.25)
      bar(
        s0 + line,
        s1 - line,
        y1 - (y1 - y0) * 0.3,
        y1 - (y1 - y0) * 0.3 + 0.05,
      )
    if (seed > 0.45) {
      const drop = seed > 0.8 ? 0.45 : 0.98
      for (const [a, b] of [
        [s0 + line, s0 + (s1 - s0) * 0.24],
        [s1 - (s1 - s0) * 0.24, s1 - line],
      ])
        wall.panel(
          parts.trim,
          [a, b],
          [y1 - (y1 - y0) * drop, y1 - line],
          shade(CURTAIN, 0.62),
          { out: -DEEP + 0.012 },
        )
    }
  }
  wall.block(
    parts.trim,
    middle,
    y0 - 0.06,
    [s1 - s0 + 0.16, 0.06, 0.1],
    shade(WHITE, 0.8),
  )
}

/** The wall around its openings. */
function pierce(
  into: Builder,
  wall: Wall,
  top: number,
  openings: ReadonlyArray<Opening>,
  floors: ReadonlyArray<readonly [number, number]>,
  paint: Tint,
  tile: number,
) {
  const look = { tile }
  floors.forEach(([y0, y1]) => {
    const row = openings
      .filter((hole) => hole.y0 >= y0 - 0.01 && hole.y1 <= y1 + 0.01)
      .sort((a, b) => a.s0 - b.s0)
    let from = 0
    for (const hole of row) {
      wall.panel(into, [from, hole.s0], [y0, y1], paint, look)
      wall.panel(into, [hole.s0, hole.s1], [y0, hole.y0], paint, look)
      wall.panel(into, [hole.s0, hole.s1], [hole.y1, y1], paint, look)
      from = hole.s1
    }
    wall.panel(into, [from, wall.length], [y0, y1], paint, look)
  })
  const last = floors.at(-1)?.[1] ?? 0
  wall.panel(into, [0, wall.length], [last, top], paint, look)
}

function beams(
  parts: Parts,
  wall: Wall,
  top: number,
  holes: Array<Opening>,
  floors: ReadonlyArray<readonly [number, number]>,
  paint: Tint,
) {
  const w = 0.17
  const put = (a: number, b: number, c: number, d: number) =>
    wall.panel(
      parts.trim,
      [Math.max(0, a), Math.min(wall.length, b)],
      [c, d],
      paint,
      {
        out: 0.03,
      },
    )
  floors.forEach(([y0, y1], level) => {
    const row = holes.filter(
      (hole) => hole.y0 >= y0 - 0.01 && hole.y1 <= y1 + 0.01,
    )
    if (row.some((hole) => hole.kind === 'shop')) return
    put(0, wall.length, y1 - w, y1 + 0.03)
    if (level > 0) put(0, wall.length, y0 + 0.03, y0 + w)
    const posts = new Set([w / 2, wall.length - w / 2])
    row.forEach((hole) => posts.add(hole.s0 - w / 2).add(hole.s1 + w / 2))
    const sorted = [...posts].sort((a, b) => a - b)
    sorted.forEach((s, index) => {
      put(s - w / 2, s + w / 2, y0, y1)
      const next = sorted[index + 1]
      if (next === undefined || next - s < 0.8) return
      const hole = row.find((one) => one.s0 >= s && one.s1 <= next)
      if (hole) {
        put(s, next, hole.y0 - w, hole.y0)
        put(s, next, hole.y1, hole.y1 + w)
      } else {
        const middle = (y0 + y1) / 2
        put(s, next, middle - w / 2, middle + w / 2)
        const lean = index % 2 ? 1 : -1
        const a = lean > 0 ? s : next
        const b = lean > 0 ? next : s
        const slant = w * 0.7 * lean
        const corners: Array<readonly [number, number]> =
          lean > 0
            ? [
                [a, y0],
                [b - slant, middle],
                [b, middle],
                [a + slant, y0],
              ]
            : [
                [b, middle],
                [b - slant, middle],
                [a, y0],
                [a + slant, y0],
              ]
        wall.shape(parts.trim, corners, paint, { out: 0.028 })
      }
    })
  })
  void top
}

const windowRow = (
  length: number,
  floor: number,
  gap: number,
  size: readonly [number, number],
  sill: number,
): Array<Opening> => {
  const count = Math.floor((length - 0.8) / gap)
  if (count < 1) return []
  const step = length / count
  return Array.from({ length: count }, (_, index) => {
    const middle = step * (index + 0.5)
    return {
      s0: middle - size[0] / 2,
      s1: middle + size[0] / 2,
      y0: floor + sill,
      y1: floor + sill + size[1],
      kind: 'window' as const,
    }
  })
}

type Slope = {
  /** Height of the roof over a point of the ground. */
  height: (x: number, z: number) => number
  /** The part of an outline under each side of the roof. */
  sides: Array<(x: number, z: number) => number>[]
  uv: (side: number, corner: Vec) => readonly [number, number]
}

/** The direction of the longest wall, which nearly every ridge follows. */
function frameOf(ring: ReadonlyArray<Point>, sideways = false) {
  let best = Infinity
  let result = { cos: 1, sin: 0, u: 0, v: 0, hu: 1, hv: 1 }
  ring.forEach(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 1) return
    const cos = (bx - ax) / length
    const sin = (bz - az) / length
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const [x, z] of ring) {
      const u = x * cos + z * sin
      const v = z * cos - x * sin
      u0 = Math.min(u0, u)
      u1 = Math.max(u1, u)
      v0 = Math.min(v0, v)
      v1 = Math.max(v1, v)
    }
    const size = (u1 - u0) * (v1 - v0)
    if (size >= best - 0.01) return
    best = size
    result = {
      cos,
      sin,
      u: (u0 + u1) / 2,
      v: (v0 + v1) / 2,
      hu: (u1 - u0) / 2,
      hv: (v1 - v0) / 2,
    }
  })
  if (result.hu < result.hv !== sideways)
    result = {
      cos: -result.sin,
      sin: result.cos,
      u: result.v,
      v: -result.u,
      hu: result.hv,
      hv: result.hu,
    }
  return { ...result, size: best }
}

/** `hip`: 0 for a hipped roof, Infinity for a gable, in between for both. */
function slopeOf(
  ring: ReadonlyArray<Point>,
  eave: number,
  pitch: number,
  hip: number,
  sideways: boolean,
): Slope {
  const { cos, sin, u, v, hu, hv } = frameOf(ring, sideways)
  const along = (x: number, z: number) => x * cos + z * sin - u
  const across = (x: number, z: number) => z * cos - x * sin - v
  const planes = [
    (x: number, z: number) => hv - across(x, z),
    (x: number, z: number) => hv + across(x, z),
    (x: number, z: number) => hu - along(x, z) + hip,
    (x: number, z: number) => hu + along(x, z) + hip,
  ].slice(0, Number.isFinite(hip) ? 4 : 2)
  const steep = Math.hypot(1, pitch)
  return {
    height: (x, z) =>
      eave + pitch * Math.min(...planes.map((plane) => plane(x, z))),
    sides: planes.map((plane, index) =>
      planes
        .filter((_, other) => other !== index)
        .map((other) => (x: number, z: number) => other(x, z) - plane(x, z)),
    ),
    uv: (side, [x, , z]) =>
      side < 2
        ? [along(x, z) / TILES, (planes[side](x, z) * steep) / TILES]
        : [across(x, z) / TILES, (planes[side](x, z) * steep) / TILES],
  }
}

function clip(
  ring: ReadonlyArray<Point>,
  keep: (x: number, z: number) => number,
): Array<Point> {
  const result: Array<Point> = []
  ring.forEach((point, index) => {
    const next = ring[(index + 1) % ring.length]
    const a = keep(...point)
    const b = keep(...next)
    if (a >= 0) result.push(point)
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b)
      result.push([
        point[0] + (next[0] - point[0]) * t,
        point[1] + (next[1] - point[1]) * t,
      ])
    }
  })
  return result
}

/** Moves every wall of an outline outwards. */
export function widen(ring: ReadonlyArray<Point>, by: number): Array<Point> {
  return ring.map((point, index) => {
    const before = ring[(index + ring.length - 1) % ring.length]
    const after = ring[(index + 1) % ring.length]
    const a = new Wall(before, point)
    const b = new Wall(point, after)
    const nx = a.nx + b.nx
    const nz = a.nz + b.nz
    const share = by / Math.max(0.35, (nx * nx + nz * nz) / 2)
    return [point[0] + nx * share, point[1] + nz * share]
  })
}

/** Cuts a bent house into straight wings, so that each gets its own ridge. */
function wings(ring: Array<Point>, depth = 0): Array<Array<Point>> {
  const count = ring.length
  if (count < 5 || depth > 5) return [ring]
  let best: { cut: number; pieces: [Array<Point>, Array<Point>] } | undefined
  for (let i = 0; i < count; i++) {
    const before = ring[(i + count - 1) % count]
    const here = ring[i]
    const after = ring[(i + 1) % count]
    const turn =
      (here[0] - before[0]) * (after[1] - here[1]) -
      (here[1] - before[1]) * (after[0] - here[0])
    const a = Math.hypot(here[0] - before[0], here[1] - before[1])
    const b = Math.hypot(after[0] - here[0], after[1] - here[1])
    if (turn > -0.35 * a * b || a < 2.2 || b < 2.2) continue
    for (const [from, length] of [
      [before, a],
      [after, b],
    ] as const) {
      const dx = (here[0] - from[0]) / length
      const dz = (here[1] - from[1]) / length
      for (let j = 0; j < count; j++) {
        if (j === i || (j + 1) % count === i) continue
        const p = ring[j]
        const q = ring[(j + 1) % count]
        const ex = q[0] - p[0]
        const ez = q[1] - p[1]
        const cross = dx * ez - dz * ex
        if (Math.abs(cross) < 1e-6) continue
        const t = ((p[0] - here[0]) * ez - (p[1] - here[1]) * ex) / cross
        const s = ((p[0] - here[0]) * dz - (p[1] - here[1]) * dx) / cross
        if (t < 0.5 || s < 0 || s > 1 || (best && t >= best.cut)) continue
        const end: Point = [here[0] + dx * t, here[1] + dz * t]
        const walk = (start: number, stop: number) => {
          const points: Array<Point> = []
          for (let k = start; ; k = (k + 1) % count) {
            points.push(ring[k])
            if (k === stop) return points
          }
        }
        best = {
          cut: t,
          pieces: [
            [...walk(i, j), end],
            [end, ...walk((j + 1) % count, i)],
          ],
        }
      }
    }
  }
  if (!best) return [ring]
  return best.pieces.flatMap((piece) => wings(piece, depth + 1))
}

type Cover = {
  eave: number
  pitch: number
  hip: number
  sideways?: boolean
  overhang?: number
  paint: Tint
  gable: { into: Builder; paint: Tint; tile: number }
  detail: boolean
  beams?: Tint
}

/** A tiled roof over one straight wing, and the gables that hold it up. */
export function cover(parts: Parts, ring: Array<Point>, look: Cover) {
  const { hv, hu } = frameOf(ring, look.sideways)
  const pitch = Math.min(look.pitch, 7.5 / hv)
  const slope = slopeOf(
    ring,
    look.eave,
    pitch,
    look.hip === Infinity ? Infinity : look.hip * hv,
    look.sideways ?? false,
  )
  const wide = look.overhang === 0 ? ring : widen(ring, look.overhang ?? 0.35)
  slope.sides.forEach((limits, side) => {
    const area = limits.reduce<Array<Point>>(clip, wide)
    if (area.length < 3) return
    parts.roof.plate(
      area.map(([x, z]): Vec => [x, slope.height(x, z) + 0.12, z]),
      look.paint,
      (corner) => slope.uv(side, corner),
    )
  })
  // The edge of the roof, and its shaded underside.
  if (look.detail)
    wide.forEach((point, index) => {
      const next = wide[(index + 1) % wide.length]
      const wall = new Wall(point, next)
      if (wall.length < 0.3) return
      const steps = split(point, next, slope)
      steps.slice(1).forEach((t, step) => {
        const [s0, s1] = [steps[step] * wall.length, t * wall.length]
        const height = (s: number) => {
          const [x, , z] = wall.at(s, 0)
          return slope.height(x, z)
        }
        const [h0, h1] = [height(s0), height(s1)]
        wall.shape(
          parts.trim,
          [
            [s0, h0 - 0.08],
            [s0, h0 + 0.13],
            [s1, h1 + 0.13],
            [s1, h1 - 0.08],
          ],
          shade(WHITE, 0.55),
        )
        parts.trim.face(
          [
            wall.at(s0, h0 - 0.08),
            wall.at(s1, h1 - 0.08),
            wall.at(s1, h1 - 0.02, -0.4),
            wall.at(s0, h0 - 0.02, -0.4),
          ],
          shade(WHITE, 0.4),
        )
      })
    })
  ring.forEach((point, index) => {
    const next = ring[(index + 1) % ring.length]
    const wall = new Wall(point, next)
    if (wall.length < 0.3) return
    const steps = split(point, next, slope)
    const line = steps.map((t): readonly [number, number] => {
      const [x, , z] = wall.at(t * wall.length, 0)
      return [t * wall.length, slope.height(x, z) + 0.04]
    })
    const peak = Math.max(...line.map(([, y]) => y))
    if (peak < look.eave + 0.12) return
    wall.shape(
      look.gable.into,
      [[0, look.eave], ...line, [wall.length, look.eave]],
      look.gable.paint,
      { tile: look.gable.tile },
    )
    if (!look.detail || peak - look.eave < 2) return
    const middle = line.reduce((a, b) => (b[1] > a[1] ? b : a))[0]
    if (look.beams) {
      const roofAt = (s: number) => {
        const [x, , z] = wall.at(s, 0)
        return slope.height(x, z)
      }
      for (let s = middle % 1.25; s < wall.length; s += 1.25)
        wall.panel(
          parts.trim,
          [s - 0.08, s + 0.08],
          [look.eave, roofAt(s) - 0.05],
          look.beams,
          { out: 0.03 },
        )
      for (let y = look.eave + 0.06; y < peak - 0.6; y += 1.5) {
        let s0 = 0
        let s1 = wall.length
        while (s0 < middle && roofAt(s0) < y + 0.16) s0 += 0.1
        while (s1 > middle && roofAt(s1) < y + 0.16) s1 -= 0.1
        wall.panel(parts.trim, [s0, s1], [y, y + 0.16], look.beams, {
          out: 0.032,
        })
      }
    }
    if (hu > 0 && peak - look.eave > 2.6) {
      const seed = chance(point[0], point[1], 3)
      const y0 = look.eave + 0.75
      const row = peak - look.eave > 4 ? [-1.1, 1.1] : [0]
      row.forEach((shift) => {
        const hole = {
          s0: middle + shift - 0.45,
          s1: middle + shift + 0.45,
          y0,
          y1: y0 + 1.2,
          kind: 'window' as const,
        }
        if (hole.s0 < 0.3 || hole.s1 > wall.length - 0.3) return
        surfaceWindow(parts, wall, hole, WHITE, seed)
      })
    }
  })
}

/** Where a wall passes under a ridge or a hip. */
function split([ax, az]: Point, [bx, bz]: Point, slope: Slope) {
  const steps = [0, 1]
  for (const limits of slope.sides)
    for (const limit of limits) {
      const a = limit(ax, az)
      const b = limit(bx, bz)
      if (a > 0 !== b > 0) steps.push(a / (a - b))
    }
  return [...new Set(steps.map((t) => Math.round(t * 1000) / 1000))].sort(
    (a, b) => a - b,
  )
}

/** A window laid on a wall instead of cut into it, for gables and far walls. */
export function surfaceWindow(
  parts: Parts,
  wall: Wall,
  hole: Omit<Opening, 'kind'>,
  frame: Tint,
  seed: number,
) {
  const { s0, s1, y0, y1 } = hole
  wall.panel(
    parts.trim,
    [s0 - 0.07, s1 + 0.07],
    [y0 - 0.07, y1 + 0.07],
    frame,
    {
      out: 0.045,
    },
  )
  const middle = (s0 + s1) / 2
  const pane = PANES[Math.floor(seed * 31) % PANES.length]
  for (const [a, b] of [
    [s0, middle - 0.035],
    [middle + 0.035, s1],
  ])
    wall.panel(parts.glass, [a, b], [y0, y1], pane, { out: 0.06 })
}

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
        : seed(1) < 0.55
          ? 'brick'
          : 'plaster')
  const floors = look.floors ?? (shed ? 1 : floorsOf(building, hall))
  const shop =
    look.shop ?? (!shed && building.shops.length > 0 && seed(4) < 0.86)
  const ground = shed ? 2.5 : shop ? 3.6 : hall ? 4.4 : 3
  const eave = ground + (floors - 1) * 2.85 + (shed ? 0 : 0.35) + (hall ? 1 : 0)
  const wallPaint =
    look.paint ??
    (style === 'brick'
      ? pick(BRICKS, 5)
      : hall
        ? tint('#c9c7c0')
        : pick(PLASTERS, 5))
  const into = style === 'brick' ? parts.brick : parts.plaster
  const tile = style === 'brick' ? BRICK : PLASTER
  const frame = look.frame ?? pick(FRAMES, 6)
  const beam = look.beams ?? (style === 'timber' ? pick(TIMBER, 7) : undefined)

  let doorDone = false
  let signs = 0
  ring.forEach((point, index) => {
    const wall = new Wall(point, ring[(index + 1) % ring.length])
    if (wall.length < 0.05) return
    const [mx, , mz] = wall.at(wall.length / 2, 0, 0.9)
    const plain =
      detail === 'far' ||
      wall.length < 1.7 ||
      shed ||
      town.inBuilding(mx, mz) !== undefined
    if (plain) {
      wall.panel(into, [0, wall.length], [0, eave], wallPaint, { tile })
      if (
        shed &&
        street &&
        wall.length > 2.4 &&
        building.streets.includes(index)
      )
        wall.panel(
          parts.trim,
          [wall.length / 2 - 1.1, wall.length / 2 + 1.1],
          [0, 2.1],
          tint('#d8d5cc'),
          { out: 0.02 },
        )
      return
    }
    const levels = Array.from({ length: floors }, (_, level) =>
      level === 0
        ? ([0, ground] as const)
        : ([ground + (level - 1) * 2.85, ground + level * 2.85] as const),
    )
    const gap = hall ? 4.2 : 1.9 + seed(8) * 0.6
    const size = hall
      ? ([2, 1.5] as const)
      : ([0.95 + seed(9) * 0.25, 1.35 + seed(10) * 0.2] as const)
    const isShop = shop && building.shops.includes(index)
    const holes: Array<Opening> = levels.flatMap(([y0], level) => {
      if (level === 0 && isShop) {
        const row = windowRow(wall.length, 0, 3, [2.45, 2.35], 0.35)
        const door = Math.floor(row.length / 2)
        return row.map((hole, at): Opening => {
          if (at !== door || (row.length === 1 && wall.length < 4.5))
            return { ...hole, kind: 'shop' }
          const middle = (hole.s0 + hole.s1) / 2
          return {
            s0: middle - 0.6,
            s1: middle + 0.6,
            y0: 0.12,
            y1: 2.7,
            kind: 'door',
          }
        })
      }
      return windowRow(wall.length, y0, gap, size, level ? 0.85 : 0.95).filter(
        ({ s0, s1, y0: low, y1 }) => {
          const [x, y, z] = wall.at((s0 + s1) / 2, (low + y1) / 2)
          return ![LIVING_ROOM, GRANDMAS].some(
            (own) => Math.hypot(own.x - x, own.y - y, own.z - z) < 0.9,
          )
        },
      )
    })
    if (!isShop && !doorDone && building.streets.includes(index) && !hall) {
      const row = holes.filter((hole) => hole.y0 < ground)
      const door = row[Math.floor(row.length / 2)]
      if (door) {
        doorDone = true
        const middle = (door.s0 + door.s1) / 2
        Object.assign(door, {
          s0: middle - 0.55,
          s1: middle + 0.55,
          y0: 0.3,
          y1: 2.75,
          kind: 'door',
        })
      }
    }
    if (!street) {
      wall.panel(into, [0, wall.length], [0, eave], wallPaint, { tile })
      holes.forEach((hole) => {
        const { s0, s1, y0, y1 } = hole
        wall.panel(parts.glass, [s0, s1], [y0, y1], PANES[1], { out: 0.05 })
      })
      return
    }
    pierce(into, wall, eave, holes, levels, wallPaint, tile)
    holes.forEach((hole, at) =>
      fill(
        parts,
        wall,
        hole,
        hole.kind === 'shop' ? shade(frame, 0.8) : frame,
        wallPaint,
        chance(wall.from[0] + at, wall.from[1], hole.y0),
      ),
    )
    if (beam) beams(parts, wall, eave, holes, levels, beam)
    // A plinth keeps the wall from growing straight out of the pavement.
    if (!isShop)
      wall.panel(parts.trim, [0, wall.length], [0, 0.28], tint('#6f6a64'), {
        out: 0.045,
      })
    if (isShop && wall.length > 4) {
      const number =
        look.sign ??
        1 + (Math.floor(seed(20) * (SIGNS.length - 1)) % (SIGNS.length - 1))
      const width = Math.min(wall.length - 0.6, 4.4)
      const middle = wall.length / 2
      wall.panel(
        parts.trim,
        [0.15, wall.length - 0.15],
        [2.86, 3.44],
        tint(['#26302e', '#ece5d6', '#3b2a22', '#dfe3dc'][number % 4]),
        { out: 0.05 },
      )
      if (signs++ < 2) signPanel(parts, wall, number, middle, 3.15, width)
      const awning = chance(point[0], point[1], 21)
      if (awning > 0.62)
        shelter(parts, wall, AWNINGS[Math.floor(awning * 40) % AWNINGS.length])
    }
  })

  const roofPaint = look.roofPaint ?? pick(ROOFS, 11)
  const flat =
    building.roof === 5 ||
    (building.roof === 0 && (hall || (shed ? seed(12) < 0.75 : area > 420)))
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
        wall.block(
          parts.trim,
          wall.length / 2,
          top - 0.2,
          [wall.length + 0.1, 0.5, 0.16],
          tint('#a8a6a0'),
          -0.12,
        )
      })
    if (area > 500) roofUnits(parts, town, building, top, seed)
    return
  }
  const wingsOf =
    ring.length > 5 && area < frameOf(ring).size * 0.88 ? wings(ring) : [ring]
  const old = street && (building.shops.length > 0 || style === 'timber')
  for (const wing of wingsOf)
    cover(parts, wing, {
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
      paint: roofPaint,
      gable: { into, paint: wallPaint, tile },
      detail: street,
      beams: beam,
    })
  if (shed || detail === 'far') return
  // Chimneys, which every ridge in this town has.
  const { cos, sin, u, v, hu, hv } = frameOf(ring)
  const along = (seed(16) - 0.5) * hu
  const x = (u + along) * cos - v * sin
  const z = (u + along) * sin + v * cos
  if (town.inBuilding(x, z) === building && hv < 9)
    parts.brick.box(
      [x, eave, z],
      [0.6, Math.min(hv * 1.05, 7.5) + 0.9, 0.6],
      -Math.atan2(sin, cos),
      tint('#c9a89a'),
    )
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

function shelter(
  parts: Parts,
  wall: Wall,
  [first, second]: readonly [Tint, Tint],
) {
  const from = 0.4
  const to = wall.length - 0.4
  const stripes = Math.max(4, Math.round((to - from) / 0.32))
  const step = (to - from) / stripes
  for (let i = 0; i < stripes; i++) {
    const [a, b] = [from + i * step, from + (i + 1) * step]
    const paint = i % 2 ? first : second
    const top = [wall.at(a, 2.95, 0.08), wall.at(b, 2.95, 0.08)] as const
    const low = [wall.at(a, 2.45, 1.35), wall.at(b, 2.45, 1.35)] as const
    const hem = [wall.at(a, 2.24, 1.36), wall.at(b, 2.24, 1.36)] as const
    parts.trim.face([low[0], top[0], top[1], low[1]], paint)
    parts.trim.face([low[1], top[1], top[0], low[0]], shade(paint, 0.55))
    parts.trim.face([hem[0], low[0], low[1], hem[1]], paint)
    parts.trim.face([hem[1], low[1], low[0], hem[0]], shade(paint, 0.55))
  }
}

/** Vents and solar panels, which is what big flat roofs look like from above. */
function roofUnits(
  parts: Parts,
  town: Town,
  building: Building,
  top: number,
  seed: (salt: number) => number,
) {
  const { cos, sin, u, v, hu, hv } = frameOf(building.ring)
  const solar = seed(30) < 0.35
  const turn = -Math.atan2(sin, cos)
  const [gapU, gapV] = solar ? [3.6, 3] : [11, 9]
  for (let a = -hu + 4; a < hu - 3; a += gapU)
    for (let b = -hv + 4; b < hv - 3; b += gapV) {
      if (!solar && chance(a, b, seed(31)) < 0.55) continue
      const x = (u + a) * cos - (v + b) * sin
      const z = (u + a) * sin + (v + b) * cos
      if (town.inBuilding(x, z) !== building) continue
      if (solar)
        parts.trim.box(
          [x, top + 0.2, z],
          [3.3, 0.08, 1.7],
          turn,
          tint('#1c2534'),
        )
      else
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
