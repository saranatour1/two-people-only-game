import { shade, tint } from './builder'
import type { Tint, Vec } from './builder'
import type { Builder } from './builder'
import { planks } from './facade'
import { SCAN_REPEATS_EVERY_M, WHITE, Wall, ZINC, pane } from './wall'
import type { Parts } from './wall'
import { chance, contains } from './town'
import type { Point } from './town'

/** Tiled roofs, and what stands on them and hangs from them. */

type Slope = {
  /** Height of the roof over a point of the ground. */
  height: (x: number, z: number) => number
  /** The part of an outline under each side of the roof. */
  sides: Array<(x: number, z: number) => number>[]
  uv: (side: number, corner: Vec) => readonly [number, number]
}

/** The direction of the longest wall, which nearly every ridge follows. */
export function frameAlongLongestWall(
  ring: ReadonlyArray<Point>,
  sideways = false,
) {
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

function slopeOf(
  ring: ReadonlyArray<Point>,
  eave: number,
  pitch: number,
  hip: number,
  sideways: boolean,
): Slope {
  const { cos, sin, u, v, hu, hv } = frameAlongLongestWall(ring, sideways)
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
        ? [
            along(x, z) / SCAN_REPEATS_EVERY_M.roof,
            (planes[side](x, z) * steep) / SCAN_REPEATS_EVERY_M.roof,
          ]
        : [
            across(x, z) / SCAN_REPEATS_EVERY_M.roof,
            (planes[side](x, z) * steep) / SCAN_REPEATS_EVERY_M.roof,
          ],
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
export function cutIntoWings(
  ring: Array<Point>,
  depth = 0,
): Array<Array<Point>> {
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
  return best.pieces.flatMap((piece) => cutIntoWings(piece, depth + 1))
}

type Cover = {
  eave: number
  pitch: number
  /** 0 for a hipped roof, Infinity for a gable, in between for both. */
  hip: number
  sideways?: boolean
  overhang?: number
  paint: Tint
  gable: { into: Builder; paint: Tint; tile: number; boards?: boolean }
  detail: boolean
  beams?: Tint
  /** The boards along the edges. */
  edge?: Tint
  /** Whether a spot is outside, so that no gutter runs through a house. */
  free?: (x: number, z: number) => boolean
  /** Without a window in the gable. */
  blind?: boolean
  dormers?: boolean
  skylights?: boolean
  rafters?: boolean
}
type Shape = Pick<Cover, 'eave' | 'pitch' | 'hip' | 'sideways'>

const slopeFor = (ring: ReadonlyArray<Point>, look: Shape) => {
  const { hv } = frameAlongLongestWall(ring, look.sideways)
  return slopeOf(
    ring,
    look.eave,
    Math.min(look.pitch, 7.5 / hv),
    look.hip === Infinity ? Infinity : look.hip * hv,
    look.sideways ?? false,
  )
}
/** How high the roof over a straight wing is at each spot. */
export const roofOver = (ring: ReadonlyArray<Point>, look: Shape) =>
  slopeFor(ring, look).height

const THICK = 0.12

/** A tiled roof over one straight wing, and the gables that hold it up. */
export function cover(parts: Parts, ring: Array<Point>, look: Cover) {
  const slope = slopeFor(ring, look)
  const overhang = look.overhang ?? 0.38
  const wide = overhang === 0 ? ring : widen(ring, overhang)
  slope.sides.forEach((limits, side) => {
    const area = limits.reduce<Array<Point>>(clip, wide)
    if (area.length < 3) return
    parts.roof.plate(
      area.map(([x, z]): Vec => [x, slope.height(x, z) + THICK, z]),
      look.paint,
      (corner) => slope.uv(side, corner),
    )
    if (look.detail)
      limits.forEach((limit, at) => {
        // Each line where two sides meet is seen from both. Once is enough.
        if ((at < side ? at : at + 1) < side) return
        const line = area.filter(([x, z]) => Math.abs(limit(x, z)) < 0.01)
        if (line.length === 2) caps(parts, line[0], line[1], slope, look.paint)
      })
  })
  if (look.detail) edges(parts, wide, slope, look, overhang)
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
    const seed = chance(point[0], point[1], 3)
    const roofAt = (s: number) => {
      const [x, , z] = wall.at(s, 0)
      return slope.height(x, z)
    }
    if (look.beams) gableBeams(parts, wall, look, middle, peak, roofAt)
    // One flat under the roof, so one window.
    const free = [-0.9, 0, 0.9].every(
      (off) => look.free?.(...spotOf(wall.at(middle + off, 0, 0.9))) ?? true,
    )
    const hole = {
      s0: middle - 0.55,
      s1: middle + 0.55,
      y0: look.eave + 0.85,
      y1: look.eave + 2.1,
    }
    const fits =
      hole.s0 > 0.3 &&
      hole.s1 < wall.length - 0.3 &&
      Math.min(roofAt(hole.s0), roofAt(hole.s1)) > hole.y1 + 0.2
    const lit = fits && free && !look.blind
    if (look.gable.boards)
      planks(
        parts,
        wall,
        (s) => roofAt(s) - 0.05,
        look.eave,
        lit ? [hole] : [],
        shade(look.gable.paint, 0.5),
      )
    if (lit) surfaceWindow(parts, wall, hole, WHITE, seed)
  })
  if (look.dormers || look.skylights) upstairs(parts, ring, slope, look)
}

const spotOf = ([x, , z]: Vec): Point => [x, z]

/** The row of round tiles along a ridge or a hip. */
function caps(parts: Parts, from: Point, to: Point, slope: Slope, roof: Tint) {
  const clay = tint('#9a5238')
  const paint: Tint = [clay[0] * roof[0], clay[1] * roof[1], clay[2] * roof[2]]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.max(1, Math.round(length / 0.7))
  const spot = (t: number): Vec => {
    const x = from[0] + (to[0] - from[0]) * t
    const z = from[1] + (to[1] - from[1]) * t
    return [x, slope.height(x, z) + THICK - 0.02, z]
  }
  for (let i = 0; i < count; i++)
    parts.detail.pipe(
      spot(i / count),
      spot((i + 1) / count),
      [0.13, 0.105],
      shade(paint, 0.8 + chance(from[0] + i, from[1], 2) * 0.4),
      { sides: 3, arc: [-0.02, 0.52] },
    )
}

/** The boards at the edge of the roof, the gutters and the pipes down. */
function edges(
  parts: Parts,
  wide: Array<Point>,
  slope: Slope,
  look: Cover,
  overhang: number,
) {
  const board = look.edge ?? shade(WHITE, 0.62)
  wide.forEach((point, index) => {
    const next = wide[(index + 1) % wide.length]
    const wall = new Wall(point, next)
    if (wall.length < 0.3) return
    const height = (s: number) => {
      const [x, , z] = wall.at(s, 0)
      return slope.height(x, z)
    }
    const steps = split(point, next, slope)
    steps.slice(1).forEach((t, step) => {
      const [s0, s1] = [steps[step] * wall.length, t * wall.length]
      const [h0, h1] = [height(s0), height(s1)]
      wall.shape(
        parts.trim,
        [
          [s0, h0 - 0.1],
          [s0, h0 + THICK],
          [s1, h1 + THICK],
          [s1, h1 - 0.1],
        ],
        board,
      )
      parts.trim.face(
        [
          wall.at(s0, h0 - 0.1),
          wall.at(s1, h1 - 0.1),
          wall.at(s1, h1 - 0.02, -overhang - 0.05),
          wall.at(s0, h0 - 0.02, -overhang - 0.05),
        ],
        shade(board, 0.7),
      )
      const level = Math.abs(h0 - h1) < 0.05 && s1 - s0 > 1.5
      const open = (s: number) =>
        look.free?.(...spotOf(wall.at(s, 0, 0.5))) ?? true
      if (!level || !open((s0 + s1) / 2)) return
      if (look.rafters)
        for (let s = s0 + 0.4; s < s1 - 0.2; s += 0.85)
          wall.block(
            parts.trim,
            s,
            h0 - 0.24,
            [0.1, 0.16, overhang],
            shade(board, 0.8),
            -overhang - 0.04,
          )
      gutter(parts, wall, s0, s1, h0 + 0.03)
      const ends = s1 - s0 > 15 ? [s0, s1] : [s0]
      for (const end of ends) {
        const s = end === s0 ? s0 + overhang + 0.16 : s1 - overhang - 0.16
        // Only at the corners of the house, not where two of its wings meet.
        const beyond = s + (end === s0 ? -1 : 1) * (overhang + 0.7)
        const corner =
          look.free?.(...spotOf(wall.at(beyond, 0, -overhang - 0.3))) ?? true
        if (!open(s) || !corner) continue
        const back = 0.07 - overhang
        const bend = wall.at(s, h0 - 0.55, back)
        parts.detail.pipe(wall.at(s, h0 - 0.04, 0.05), bend, 0.045, ZINC)
        parts.detail.pipe(wall.at(s, 0, back), bend, 0.045, ZINC)
        for (let y = 1.2; y < h0 - 0.8; y += 1.9)
          wall.block(
            parts.detail,
            s,
            y,
            [0.13, 0.03, 0.1],
            shade(ZINC, 0.8),
            back - 0.06,
          )
      }
    })
  })
}

/** A half-round gutter of zinc. */
function gutter(parts: Parts, wall: Wall, s0: number, s1: number, up: number) {
  const r = 0.075
  const around = [0, 1, 2, 3].map((step) => {
    const angle = Math.PI + (step / 3) * Math.PI
    return [0.075 - Math.cos(angle) * -r, up + Math.sin(angle) * r] as const
  })
  around.slice(1).forEach(([out, y], step) => {
    const [before, height] = around[step]
    const middle = (step + 0.5) / 3
    parts.detail.facing(
      wall.way(0, -Math.sin(middle * Math.PI), -Math.cos(middle * Math.PI)),
      [
        wall.at(s0, height, before),
        wall.at(s1, height, before),
        wall.at(s1, y, out),
        wall.at(s0, y, out),
      ],
      ZINC,
    )
  })
  parts.detail.facing(
    [0, 1, 0],
    [
      wall.at(s0, up - 0.012, 0),
      wall.at(s1, up - 0.012, 0),
      wall.at(s1, up - 0.012, 0.15),
      wall.at(s0, up - 0.012, 0.15),
    ],
    shade(ZINC, 0.45),
  )
}

function gableBeams(
  parts: Parts,
  wall: Wall,
  look: Cover,
  middle: number,
  peak: number,
  roofAt: (s: number) => number,
) {
  const paint = look.beams!
  const { wood } = parts
  const window = [middle - 0.7, middle + 0.7] as const
  const put = (
    s0: number,
    s1: number,
    y0: number,
    y1: number,
    turned = false,
  ) =>
    wall.slab(
      wood,
      [s0, s1],
      [y0, y1],
      shade(paint, 0.8 + chance(s0, y0) * 0.5),
      {
        deep: 0.028,
        tile: SCAN_REPEATS_EVERY_M.wood,
        turned,
      },
    )
  const posts = [window[0] - 0.08, window[1] + 0.08]
  for (let s = window[0] - 1.25; s > 0.3; s -= 1.17) posts.push(s)
  for (let s = window[1] + 1.25; s < wall.length - 0.3; s += 1.17) posts.push(s)
  posts.forEach((s) =>
    put(
      s - 0.08,
      s + 0.08,
      look.eave,
      Math.min(roofAt(s - 0.08), roofAt(s + 0.08)) - 0.02,
    ),
  )
  for (let y = look.eave + 0.02; y < peak - 0.7; y += 1.1) {
    let s0 = 0
    let s1 = wall.length
    while (s0 < middle && roofAt(s0) < y + 0.16) s0 += 0.1
    while (s1 > middle && roofAt(s1) < y + 0.16) s1 -= 0.1
    const behind = y > look.eave + 0.6 && y < look.eave + 2.1
    if (!behind) put(s0, s1, y, y + 0.16, true)
    else {
      put(s0, window[0], y, y + 0.16, true)
      put(window[1], s1, y, y + 0.16, true)
    }
  }
}

/** Rooms under the roof get a dormer or a window that lies in the tiles. */
function upstairs(
  parts: Parts,
  ring: Array<Point>,
  { height }: Slope,
  look: Cover,
) {
  const { cos, sin, u, v, hu, hv } = frameAlongLongestWall(ring, look.sideways)
  const pitch = Math.min(look.pitch, 7.5 / hv)
  const at = (a: number, b: number): Point => [
    (u + a) * cos - (v + b) * sin,
    (u + a) * sin + (v + b) * cos,
  ]
  const count = Math.min(3, Math.floor((hu * 2) / 7))
  for (const side of [1, -1])
    for (let i = 0; i < count; i++) {
      const a = -hu + ((i + 0.5) / count) * hu * 2
      const inward = 1.15
      const b = side * (hv - inward)
      const [w, h, rise] = [1.7, 1.25, 0.6]
      const fits = [-w, w].every((da) => contains(ring, ...at(a + da, b)))
      if (!fits || inward + (h + rise) / pitch > hv - 0.3) continue
      const [x, z] = at(a, b)
      const wall = new Wall(
        at(a + (side * w) / 2, b),
        at(a - (side * w) / 2, b),
        height(x, z),
      )
      if (look.dormers) dormer(parts, wall, [w, h, rise], pitch, look, i + side)
      else if (chance(x, z, 6) > 0.5) skylight(parts, wall, pitch)
    }
}

function dormer(
  parts: Parts,
  wall: Wall,
  [w, h, rise]: Vec,
  pitch: number,
  look: Cover,
  seed: number,
) {
  const { trim, roof } = parts
  const paint = look.edge ?? shade(WHITE, 0.8)
  const side = tint('#6b6e72')
  wall.panel(trim, [0, w], [0, h], paint)
  wall.shape(
    trim,
    [
      [0, h],
      [w / 2, h + rise],
      [w, h],
    ],
    paint,
  )
  const hole = { s0: 0.22, s1: w - 0.22, y0: 0.2, y1: h - 0.04 }
  surfaceWindow(parts, wall, hole, WHITE, chance(...wall.from, seed))
  for (const s of [0, w])
    trim.facing(
      wall.way(s ? 1 : -1, 0, 0),
      [wall.at(s, 0), wall.at(s, h), wall.at(s, h, -h / pitch)],
      side,
    )
  const eave = h - 0.08
  for (const s of [-0.16, w + 0.16]) {
    const corners = [
      wall.at(s, eave, 0.18),
      wall.at(w / 2, h + rise, 0.18),
      wall.at(w / 2, h + rise, -(h + rise) / pitch),
      wall.at(s, eave, -eave / pitch),
    ]
    const uv = [
      [0, 0],
      [0, 1.1],
      [2.4, 1.1],
      [1.4, 0],
    ]
    roof.facing(
      [0, 1, 0],
      corners.map(([x, y, z]): Vec => [x, y + 0.08, z]),
      look.paint,
      (corner) => {
        const index = corners.findIndex(
          ([x, , z]) => x === corner[0] && z === corner[2],
        )
        return [
          uv[index][0] / SCAN_REPEATS_EVERY_M.roof,
          uv[index][1] / SCAN_REPEATS_EVERY_M.roof,
        ]
      },
    )
    trim.facing(
      [0, -1, 0],
      corners.map(([x, y, z]): Vec => [x, y - 0.02, z]),
      shade(paint, 0.6),
    )
    trim.facing(
      wall.way(0, 0, 1),
      [
        wall.at(s, eave - 0.02, 0.18),
        wall.at(w / 2, h + rise - 0.02, 0.18),
        wall.at(w / 2, h + rise + 0.08, 0.18),
        wall.at(s, eave + 0.08, 0.18),
      ],
      paint,
    )
  }
}

function skylight(parts: Parts, wall: Wall, pitch: number) {
  const steep = Math.hypot(1, pitch)
  const spot = (s: number, up: number, off: number) =>
    wall.at(s, (up * pitch + off) / steep + THICK, (off * pitch - up) / steep)
  const plate = (
    into: Builder,
    [a, b, c, d]: readonly [number, number, number, number],
    off: number,
    paint: Tint,
  ) =>
    into.facing(
      wall.way(0, 1, pitch),
      [spot(a, c, off), spot(b, c, off), spot(b, d, off), spot(a, d, off)],
      paint,
    )
  plate(parts.trim, [0.4, 1.3, 0, 1.3], 0.09, tint('#4b4f53'))
  plate(parts.glass, [0.5, 1.2, 0.1, 1.18], 0.1, tint('#1d262c'))
  for (const [a, b, c, d] of [
    [0.4, 1.3, 0, 0],
    [0.4, 0.4, 0, 1.3],
    [1.3, 1.3, 0, 1.3],
  ])
    parts.trim.facing(
      wall.way(a === b ? (a > 1 ? 1 : -1) : 0, 0, a === b ? 0 : 1),
      [spot(a, c, 0), spot(b, d, 0), spot(b, d, 0.09), spot(a, c, 0.09)],
      tint('#3f4346'),
    )
}

/** Bricks, a stone lid, two pots and the lead around its foot. */
export function chimney(
  parts: Parts,
  [x, z]: Point,
  turn: number,
  roof: number,
  paint: Tint,
  detail = true,
) {
  const top = roof + 1.15
  parts.brick.box(
    [x, roof - 1.4, z],
    [0.84, 2.45, 0.6],
    turn,
    paint,
    SCAN_REPEATS_EVERY_M.brick,
  )
  if (!detail) return
  parts.trim.box([x, roof - 0.9, z], [0.94, 0.94, 0.7], turn, tint('#6d7275'))
  parts.trim.box([x, top - 0.1, z], [0.98, 0.1, 0.74], turn, tint('#9a958b'))
  for (const side of [-0.2, 0.2]) {
    const [px, pz] = [x + Math.cos(turn) * side, z - Math.sin(turn) * side]
    const clay = tint('#9a5a40')
    parts.trim.pipe([px, top, pz], [px, top + 0.32, pz], [0.12, 0.095], clay)
    parts.trim.box(
      [px, top + 0.3, pz],
      [0.1, 0.012, 0.1],
      turn,
      tint('#1a1817'),
    )
  }
}

/** A window laid on a wall instead of cut into it, for gables and far walls. */
export function surfaceWindow(
  parts: Parts,
  wall: Wall,
  { s0, s1, y0, y1 }: Record<'s0' | 's1' | 'y0' | 'y1', number>,
  frame: Tint,
  seed: number,
) {
  const bar = (a: number, b: number, c: number, d: number, deep = 0.075) =>
    wall.slab(parts.detail, [a, b], [c, d], frame, { deep })
  bar(s0 - 0.08, s0, y0, y1)
  bar(s1, s1 + 0.08, y0, y1)
  bar(s0 - 0.08, s1 + 0.08, y1, y1 + 0.08)
  bar(s0 - 0.12, s1 + 0.12, y0 - 0.08, y0, 0.12)
  const middle = (s0 + s1) / 2
  if (s1 - s0 > 0.8) bar(middle - 0.045, middle + 0.045, y0, y1, 0.065)
  pane(parts, wall, [s0, s1], [y0, y1], 'room', seed, 0.02)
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
