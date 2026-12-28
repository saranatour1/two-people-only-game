import { Builder, tint } from './builder.ts'
import type { Tint, Vec } from './builder'
import type { Point } from './town'

const MATERIALS = [
  'brick',
  'plaster',
  'roof',
  'wood',
  'trim',
  'detail',
  'glass',
  'signs',
  'creeper',
] as const
export type Parts = Record<(typeof MATERIALS)[number], Builder>
export const newParts = () =>
  Object.fromEntries(
    MATERIALS.map((name) => [name, new Builder()]),
  ) as unknown as Parts

export const SCAN_REPEATS_EVERY_M = {
  brick: 1.14,
  plaster: 2.5,
  roof: 2.6,
  wood: 1.2,
}

const TALLEST_ROOF_M = 32
export function under<T>(parts: Parts, eave: number, make: () => T) {
  const walls = [parts.brick, parts.plaster, parts.wood]
  walls.forEach((into) => (into.mark = Math.min(1, eave / TALLEST_ROOF_M)))
  const made = make()
  walls.forEach((into) => (into.mark = 1))
  return made
}

export const WHITE = tint('#f1eee6')
export const ZINC = tint('#8d9599')

type Span = readonly [from: number, to: number]
type Flat = { out?: number; tile?: number; turned?: boolean }

export class Wall {
  readonly length: number
  readonly nx: number
  readonly nz: number
  private readonly dx: number
  private readonly dz: number
  readonly from: Point
  readonly to: Point
  readonly base: number
  constructor(from: Point, to: Point, base = 0) {
    this.from = from
    this.to = to
    this.base = base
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
  find([x, z]: Point) {
    const [a, b] = [x - this.from[0], z - this.from[1]]
    return { along: a * this.dx + b * this.dz, out: a * this.nx + b * this.nz }
  }
  way(along: number, up: number, out: number): Vec {
    return [
      this.dx * along + this.nx * out,
      up,
      this.dz * along + this.nz * out,
    ]
  }
  get turn() {
    return Math.atan2(this.nx, this.nz)
  }
  panel(
    into: Builder,
    [s0, s1]: Span,
    [y0, y1]: Span,
    paint: Tint,
    look: Flat = {},
  ) {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return
    this.shape(
      into,
      [
        [s0, y0],
        [s0, y1],
        [s1, y1],
        [s1, y0],
      ],
      paint,
      look,
    )
  }
  shape(
    into: Builder,
    points: ReadonlyArray<readonly [number, number]>,
    paint: Tint,
    { out = 0, tile = 1, turned = false }: Flat = {},
  ) {
    into.face(
      points.map(([s, y]) => this.at(s, y, out)),
      paint,
      (_, index) => {
        const [s, y] = points[index]
        return turned ? [y / tile, s / tile] : [s / tile, y / tile]
      },
    )
  }
  slab(
    into: Builder,
    [s0, s1]: Span,
    [y0, y1]: Span,
    paint: Tint,
    {
      back = 0,
      deep = 0.04,
      tile = 1,
      turned = false,
      edges = 'all',
    }: {
      back?: number
      deep?: number
      tile?: number
      turned?: boolean
      edges?: 'all' | 'top' | 'bottom' | 'left' | 'right' | 'sides' | 'none'
    } = {},
  ) {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return
    const out = back + deep
    this.panel(into, [s0, s1], [y0, y1], paint, { out, tile, turned })
    const seen = (side: 'top' | 'bottom' | 'left' | 'right') =>
      edges === 'all' ||
      edges === side ||
      (edges === 'sides' && (side === 'left' || side === 'right'))
    const edge = (a: Span, b: Span, way: Vec) =>
      into.facing(
        way,
        [
          this.at(...a, out),
          this.at(...b, out),
          this.at(...b, back),
          this.at(...a, back),
        ],
        paint,
        (_, index) => [
          (index === 1 || index === 2
            ? Math.hypot(b[0] - a[0], b[1] - a[1])
            : 0) / tile,
          (index > 1 ? deep : 0) / tile,
        ],
      )
    if (seen('bottom')) edge([s0, y0], [s1, y0], [0, -1, 0])
    if (seen('top')) edge([s0, y1], [s1, y1], [0, 1, 0])
    if (seen('left')) edge([s0, y0], [s0, y1], this.way(-1, 0, 0))
    if (seen('right')) edge([s1, y0], [s1, y1], this.way(1, 0, 0))
  }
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

export type Opening = {
  s0: number
  s1: number
  y0: number
  y1: number
  kind: 'window' | 'shop' | 'door'
}

const BEHIND_PANE = { room: 0.1, shop: 0.4, entry: 0.5, framed: 0.7 } as const

export function pane(
  parts: Pick<Parts, 'glass'>,
  wall: Wall,
  [s0, s1]: Span,
  [y0, y1]: Span,
  behind: keyof typeof BEHIND_PANE,
  seed: number,
  out: number,
) {
  const span = [
    [s0, y0],
    [s0, y1],
    [s1, y1],
    [s1, y0],
  ] as const
  shapedPane(parts, wall, span, behind, seed, out)
}

export function shapedPane(
  { glass }: Pick<Parts, 'glass'>,
  wall: Wall,
  points: ReadonlyArray<readonly [number, number]>,
  behind: keyof typeof BEHIND_PANE,
  seed: number,
  out: number,
) {
  const across = points.map(([s]) => s)
  const up = points.map(([, y]) => y)
  const [s0, y0] = [Math.min(...across), Math.min(...up)]
  const [wide, tall] = [Math.max(...across) - s0, Math.max(...up) - y0]
  glass.mark = 0.02 + (seed % 1) * 0.9
  glass.face(
    points.map(([s, y]) => wall.at(s, y, out)),
    [wide / 8, tall / 8, BEHIND_PANE[behind]],
    (_, index) => [
      (points[index][0] - s0) / wide,
      (points[index][1] - y0) / tall,
    ],
  )
  glass.mark = 1
}
