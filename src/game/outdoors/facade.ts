import { shade, tint } from './builder'
import type { Builder, Tint } from './builder'
import { LAMP_GLASS } from './lanterns'
import { SCAN_REPEATS_EVERY_M, WHITE, ZINC, pane } from './wall'
import type { Opening, Parts, Wall } from './wall'
import { chance } from './town'

/** Windows, doors, shop fronts and beams: everything that is on a wall. */

const DOORS = [
  '#5b3a26',
  '#274a42',
  '#6d2b22',
  '#2f3b4c',
  '#ddd9cf',
  '#40443f',
].map((hex) => tint(hex))
const SHUTTERS = ['#33513f', '#5a3a28', '#3c4f62', '#7a2f26'].map((hex) =>
  tint(hex),
)
const AWNINGS = [
  ['#a5342c', '#f1ece0'],
  ['#2f5a4a', '#f1ece0'],
  ['#c98a2e', '#f4eedf'],
  ['#31506e', '#eef0ee'],
].map(([a, b]) => [tint(a), tint(b)] as const)
const STONE = tint('#8e8a82')
const DARK = tint('#23211f')

/** How far a window sits back in its wall. */
const WINDOW_DEPTH_M = 0.14

/** What goes around the windows of one house. */
export type Finish = {
  frame: Tint
  /** The colour of the wall itself. */
  wall: Tint
  around: 'brick' | 'band' | 'plain' | 'shutters'
  /** Little panes, as in the timbered houses. */
  small?: boolean
  /** Whether there is room for a little roof over the front door. */
  canopy?: boolean
}

/** About one flat for every six metres of street, with one window each. */
const STREET_PER_FLAT_M = 6

type Row = {
  floors: ReadonlyArray<readonly [number, number]>
  /** Whether a street runs along it. Other walls are nearly blank. */
  street: boolean
  shop: boolean
  hall: boolean
  seed: number
  /** How far along the wall its door is, or true to choose a place. */
  door?: number | true
  /** Where something else hangs, which needs the wall for itself. */
  clear: ReadonlyArray<{ along: number; half: number; up: number; top: number }>
  /** Metres for each window, for houses that are not like the others. */
  each?: number
}

/** Where the holes in a wall go. */
export function openings(wall: Wall, row: Row): Array<Opening> {
  const { length } = wall
  const { floors, street, shop, hall, seed } = row
  if (length < 2.6) return []
  const each = row.each ?? (hall ? 7 : street ? STREET_PER_FLAT_M : 9.5)
  const count =
    !street && length < 6.5 ? 0 : Math.max(1, Math.round(length / each))
  const step = length / Math.max(1, count)
  // Old houses with a rhythm of their own have narrow, tall windows.
  const wide = Math.min(
    length - 1.4,
    hall ? 2.8 : row.each || length < 4 ? 1.15 : 1.35 + seed * 0.5,
  )
  const tall = hall ? 1.2 : row.each ? 1.7 : 1.4 + seed * 0.15
  const middles = Array.from({ length: count }, (_, at) => step * (at + 0.5))
  const holes = floors.flatMap(([y0], level) => {
    const sill = hall ? 2.1 : level ? 0.88 : 0.98
    return middles.map((middle): Opening => ({
      s0: middle - wide / 2,
      s1: middle + wide / 2,
      y0: y0 + sill,
      y1: y0 + sill + tall,
      kind: 'window',
    }))
  })
  const ground = (hole: Opening) => hole.y0 < floors[0][1]
  if (shop) {
    const upper = holes.filter((hole) => !ground(hole))
    const units = Math.max(1, Math.round(length / 5.6))
    const unit = length / units
    const doorway = 1.15
    const front = Array.from({ length: units }, (_, at): Array<Opening> => {
      const from = unit * at + 0.45
      const to = unit * (at + 1) - 0.45
      const shows = (s0: number, s1: number): Opening => ({
        s0,
        s1,
        y0: 0.42,
        y1: 2.72,
        kind: 'shop',
      })
      if (at !== Math.floor(units / 2) || to - from < 3)
        return to - from > 0.8 ? [shows(from, to)] : []
      const wanted =
        typeof row.door === 'number'
          ? Math.min(to - doorway, Math.max(from, row.door - doorway / 2))
          : from + (to - from) * 0.62
      const parts: Array<Opening> = [
        { s0: wanted, s1: wanted + doorway, y0: 0.06, y1: 2.72, kind: 'door' },
      ]
      if (wanted - from > 1.1) parts.push(shows(from, wanted - 0.25))
      if (to - wanted - doorway > 1.1)
        parts.push(shows(wanted + doorway + 0.25, to))
      return parts
    }).flat()
    return away([...upper, ...front], row)
  }
  if (row.door === undefined) return away(holes, row)
  // Beside the windows: between two of them, or at the end of a short wall.
  const beside =
    count > 1
      ? middles.slice(1).map((middle) => middle - step / 2)
      : [length * 0.2 + 0.2, length * 0.8 - 0.2]
  const places =
    typeof row.door === 'number'
      ? [row.door]
      : beside.sort(
          (a, b) => Math.abs(a - length / 2) - Math.abs(b - length / 2),
        )
  const [door] = away(
    places.map((middle): Opening => ({
      s0: middle - 0.55,
      s1: middle + 0.55,
      y0: 0.32,
      y1: 2.72,
      kind: 'door',
    })),
    row,
  ).filter(({ s0, s1 }) => s0 >= 0.25 && s1 <= length - 0.25)
  if (!door) return away(holes, row)
  return [
    ...away(holes, row).filter(
      (hole) =>
        !ground(hole) || hole.s0 > door.s1 + 0.35 || hole.s1 < door.s0 - 0.35,
    ),
    door,
  ]
}

const away = (holes: Array<Opening>, { clear }: Row) =>
  holes.filter((hole) =>
    clear.every(
      ({ along, half, up, top }) =>
        along + half < hole.s0 ||
        along - half > hole.s1 ||
        up > hole.y1 ||
        top < hole.y0,
    ),
  )

/** Fills a hole in a wall with a frame, panes and a sill. */
export function fill(
  parts: Parts,
  wall: Wall,
  hole: Opening,
  finish: Finish,
  seed: number,
) {
  const { s0, s1, y0, y1, kind } = hole
  const inside = shade(finish.wall, finish.around === 'brick' ? 0.32 : 0.8)
  const { detail: trim } = parts
  const reveal = (
    a: readonly [number, number],
    b: readonly [number, number],
    way: readonly [number, number],
  ) =>
    trim.facing(
      wall.way(way[0], way[1], 0),
      [
        wall.at(...a),
        wall.at(...a, -WINDOW_DEPTH_M),
        wall.at(...b, -WINDOW_DEPTH_M),
        wall.at(...b),
      ],
      inside,
    )
  reveal([s0, y0], [s0, y1], [1, 0])
  reveal([s1, y0], [s1, y1], [-1, 0])
  reveal([s0, y1], [s1, y1], [0, -1])
  if (kind === 'door') return doorway(parts, wall, hole, finish, seed)
  if (kind === 'shop') return display(parts, wall, hole, finish, seed)

  pane(parts, wall, [s0, s1], [y0, y1], 'room', seed, -WINDOW_DEPTH_M)
  const { frame } = finish
  type Edges = 'top' | 'bottom' | 'left' | 'right' | 'sides' | 'none'
  const bar = (
    a: number,
    b: number,
    c: number,
    d: number,
    edges: Edges,
    deep = 0.05,
  ) =>
    wall.slab(trim, [a, b], [c, d], frame, {
      back: -WINDOW_DEPTH_M,
      deep,
      edges,
    })
  const line = 0.065
  bar(s0, s0 + line, y0, y1, 'right')
  bar(s1 - line, s1, y0, y1, 'left')
  bar(s0 + line, s1 - line, y0, y0 + line, 'top')
  bar(s0 + line, s1 - line, y1 - line, y1, 'bottom')
  const width = s1 - s0
  // Two sashes, or a big one with a narrow one beside it.
  const split = finish.small || seed < 0.7 ? 0.5 : seed < 0.85 ? 0.34 : 0.66
  const middle = s0 + width * split
  if (width > 0.95)
    bar(middle - 0.055, middle + 0.055, y0 + line, y1 - line, 'sides', 0.065)
  if (finish.small)
    for (const [a, b] of [
      [s0 + line, middle - 0.055],
      [middle + 0.055, s1 - line],
    ]) {
      for (const up of [0.36, 0.68]) {
        const y = y0 + (y1 - y0) * up
        bar(a, b, y, y + 0.028, 'none', 0.03)
      }
      const half = (a + b) / 2
      if (b - a > 0.5)
        bar(half - 0.014, half + 0.014, y0 + line, y1 - line, 'none', 0.032)
    }

  // The sill, and what the builders put around the hole.
  if (finish.around === 'brick') {
    wall.slab(
      parts.brick,
      [s0 - 0.06, s1 + 0.06],
      [y0 - 0.1, y0],
      shade(finish.wall, 0.8),
      {
        back: -WINDOW_DEPTH_M,
        deep: WINDOW_DEPTH_M + 0.05,
        tile: SCAN_REPEATS_EVERY_M.brick,
        turned: true,
      },
    )
    return
  }
  const sill = finish.around === 'plain' ? ZINC : shade(WHITE, 0.72)
  wall.slab(trim, [s0 - 0.08, s1 + 0.08], [y0 - 0.055, y0 + 0.005], sill, {
    back: -WINDOW_DEPTH_M,
    deep: WINDOW_DEPTH_M + 0.08,
  })
  if (finish.around === 'band') {
    const band = shade(WHITE, 0.92)
    const w = 0.13
    const around = (a: number, b: number, c: number, d: number, deep: number) =>
      wall.slab(trim, [a, b], [c, d], band, { deep })
    around(s0 - w, s0, y0 - 0.05, y1, 0.035)
    around(s1, s1 + w, y0 - 0.05, y1, 0.035)
    around(s0 - w, s1 + w, y1, y1 + w, 0.035)
    around(s0 - w - 0.05, s1 + w + 0.05, y1 + w, y1 + w + 0.05, 0.09)
  }
  if (finish.around === 'shutters') {
    const paint = SHUTTERS[Math.floor(chance(...wall.from, 5) * 4)]
    const half = Math.min(0.62, width / 2)
    for (const [a, b] of [
      [s0 - half - 0.05, s0 - 0.05],
      [s1 + 0.05, s1 + half + 0.05],
    ]) {
      wall.slab(trim, [a, b], [y0 - 0.02, y1 + 0.02], paint, { deep: 0.045 })
      for (let y = y0 + 0.1; y < y1 - 0.1; y += 0.11)
        wall.panel(
          trim,
          [a + 0.07, b - 0.07],
          [y, y + 0.055],
          shade(paint, 0.55),
          {
            out: 0.049,
          },
        )
    }
  }
}

/** A front door with a step, a lamp and sometimes a little roof. */
function doorway(
  parts: Parts,
  wall: Wall,
  { s0, s1, y0, y1 }: Opening,
  { frame, wall: around, canopy = true }: Finish,
  seed: number,
) {
  const { detail: trim } = parts
  const shop = y0 < 0.2
  const paint = shop
    ? shade(frame, 0.9)
    : DOORS[Math.floor(seed * DOORS.length)]
  const top = shop ? y1 - 0.45 : Math.min(y1, y0 + 2.08)
  const back = -WINDOW_DEPTH_M
  const line = 0.075
  wall.slab(trim, [s0, s0 + line], [y0, y1], frame, { back, deep: 0.07 })
  wall.slab(trim, [s1 - line, s1], [y0, y1], frame, { back, deep: 0.07 })
  wall.slab(trim, [s0 + line, s1 - line], [top, top + line], frame, {
    back,
    deep: 0.07,
  })
  wall.slab(trim, [s0 + line, s1 - line], [y1 - 0.05, y1], frame, {
    back,
    deep: 0.07,
  })
  pane(parts, wall, [s0 + line, s1 - line], [top, y1], 'shop', seed, back)
  const [a, b] = [s0 + line, s1 - line]
  if (shop) {
    pane(parts, wall, [a, b], [y0, top], 'shop', seed, back)
    for (const [c, d] of [
      [a, a + 0.08],
      [b - 0.08, b],
    ])
      wall.slab(trim, [c, d], [y0, top], paint, { back, deep: 0.05 })
    wall.slab(trim, [a, b], [y0, y0 + 0.24], paint, { back, deep: 0.05 })
    wall.slab(trim, [a, b], [top - 0.09, top], paint, { back, deep: 0.05 })
  } else {
    wall.panel(trim, [a, b], [y0, top], paint, { out: back + 0.03 })
    const glazed = seed * 7 - Math.floor(seed * 7) > 0.4
    const inner: ReadonlyArray<readonly [number, number]> = [
      [0.16, 0.86],
      [1, top - y0 - 0.16],
    ]
    inner.forEach(([c, d], at) => {
      const hole = [a + 0.15, b - 0.15] as const
      if (at && glazed)
        pane(parts, wall, hole, [y0 + c, y0 + d], 'room', 0.13, back + 0.035)
      else
        wall.slab(trim, hole, [y0 + c, y0 + d], shade(paint, 1.2), {
          back: back + 0.03,
          deep: 0.022,
        })
    })
  }
  wall.block(trim, b - 0.09, y0 + 0.86, [0.03, 0.34, 0.05], ZINC, back + 0.05)
  if (shop) {
    wall.block(
      trim,
      (s0 + s1) / 2,
      0,
      [s1 - s0, 0.07, 0.2],
      STONE,
      -WINDOW_DEPTH_M,
    )
    return
  }
  // Two steps of stone, a lamp, the bells and a letter box.
  const middle = (s0 + s1) / 2
  wall.block(trim, middle, 0, [s1 - s0 + 0.5, y0 / 2, 0.62], shade(STONE, 0.94))
  wall.block(trim, middle, 0, [s1 - s0 + 0.3, y0, 0.32], STONE)
  wall.block(
    trim,
    middle,
    0,
    [s1 - s0, y0, WINDOW_DEPTH_M],
    STONE,
    -WINDOW_DEPTH_M,
  )
  wall.block(trim, s1 + 0.24, y0 + 1.68, [0.13, 0.24, 0.12], DARK, 0)
  wall.block(
    parts.glass,
    s1 + 0.24,
    y0 + 1.72,
    [0.09, 0.14, 0.14],
    LAMP_GLASS,
    0,
  )
  wall.block(trim, s1 + 0.25, y0 + 0.96, [0.24, 0.32, 0.09], tint('#b9bdbd'), 0)
  wall.block(trim, s0 - 0.2, y0 + 1.05, [0.1, 0.2, 0.02], ZINC, 0)
  if (canopy && seed > 0.55) {
    const trim = parts.trim
    const [l, r] = [s0 - 0.3, s1 + 0.3]
    const up = y1 + 0.12
    const under2 = shade(around, 0.4)
    trim.facing(
      wall.way(0, 1, 0.4),
      [
        wall.at(l, up + 0.3, 0.02),
        wall.at(r, up + 0.3, 0.02),
        wall.at(r, up, 0.85),
        wall.at(l, up, 0.85),
      ],
      tint('#4a4d50'),
    )
    trim.facing(
      wall.way(0, -1, 0),
      [
        wall.at(l, up + 0.25, 0.02),
        wall.at(r, up + 0.25, 0.02),
        wall.at(r, up - 0.05, 0.85),
        wall.at(l, up - 0.05, 0.85),
      ],
      under2,
    )
    wall.slab(trim, [l, r], [up - 0.06, up + 0.01], tint('#5a5d60'), {
      back: 0.8,
      deep: 0.06,
    })
    for (const s of [l + 0.05, r - 0.05])
      trim.bar(
        wall.at(s, up - 0.5, 0.02),
        wall.at(s, up, 0.7),
        0.05,
        tint('#4a4d50'),
      )
  }
}

/** A shop window: big panes in slim frames on a low wall. */
function display(
  parts: Parts,
  wall: Wall,
  { s0, s1, y0, y1 }: Opening,
  { frame }: Finish,
  seed: number,
) {
  const { detail: trim } = parts
  pane(parts, wall, [s0, s1], [y0, y1], 'shop', seed, -WINDOW_DEPTH_M)
  const bar = (a: number, b: number, c: number, d: number) =>
    wall.slab(trim, [a, b], [c, d], frame, {
      back: -WINDOW_DEPTH_M,
      deep: 0.075,
    })
  const line = 0.07
  bar(s0, s0 + line, y0, y1)
  bar(s1 - line, s1, y0, y1)
  bar(s0 + line, s1 - line, y0, y0 + line)
  bar(s0 + line, s1 - line, y1 - line, y1)
  const sheets = Math.max(1, Math.round((s1 - s0) / 1.9))
  for (let i = 1; i < sheets; i++) {
    const s = s0 + ((s1 - s0) * i) / sheets
    bar(s - 0.03, s + 0.03, y0 + line, y1 - line)
  }
  wall.slab(trim, [s0 - 0.05, s1 + 0.05], [y0 - 0.06, y0], STONE, {
    back: -WINDOW_DEPTH_M,
    deep: WINDOW_DEPTH_M + 0.07,
  })
}

/** The wall around its openings. */
export function wallAroundOpenings(
  into: Builder,
  wall: Wall,
  top: number,
  holes: ReadonlyArray<Opening>,
  floors: ReadonlyArray<readonly [number, number]>,
  paint: Tint,
  tile: number,
  /** Bricks standing on end carry the wall over each hole. */
  lintels: boolean,
) {
  const look = { tile }
  floors.forEach(([y0, y1]) => {
    const row = holes
      .filter((hole) => hole.y0 >= y0 - 0.01 && hole.y1 <= y1 + 0.01)
      .sort((a, b) => a.s0 - b.s0)
    let from = 0
    for (const hole of row) {
      wall.panel(into, [from, hole.s0], [y0, y1], paint, look)
      const span = [hole.s0, hole.s1] as const
      wall.panel(into, span, [y0, hole.y0], paint, look)
      const arch = lintels ? Math.min(y1, hole.y1 + 0.235) : hole.y1
      wall.panel(into, span, [hole.y1, arch], shade(paint, 0.82), {
        tile,
        turned: true,
      })
      wall.panel(into, span, [arch, y1], paint, look)
      from = hole.s1
    }
    wall.panel(into, [from, wall.length], [y0, y1], paint, look)
  })
  const last = floors.at(-1)?.[1] ?? 0
  wall.panel(into, [0, wall.length], [last, top], paint, look)
}

/** The gaps between upright boards. */
export function planks(
  parts: Parts,
  wall: Wall,
  top: (s: number) => number,
  foot: number,
  holes: ReadonlyArray<Pick<Opening, 's0' | 's1' | 'y0' | 'y1'>>,
  paint: Tint,
) {
  for (let s = 0.2; s < wall.length - 0.05; s += 0.2) {
    let from = foot
    const over = holes
      .filter((hole) => hole.s0 - 0.16 < s && hole.s1 + 0.16 > s)
      .sort((a, b) => a.y0 - b.y0)
    const gap = (to: number) =>
      wall.panel(parts.detail, [s - 0.009, s + 0.009], [from, to], paint, {
        out: 0.008,
      })
    for (const hole of over) {
      gap(hole.y0 - 0.1)
      from = hole.y1 + 0.18
    }
    gap(top(s))
  }
}

/** The oak frame of a timbered house, standing a little out of the wall. */
export function beams(
  parts: Parts,
  wall: Wall,
  top: number,
  holes: ReadonlyArray<Opening>,
  floors: ReadonlyArray<readonly [number, number]>,
  paint: Tint,
) {
  const w = 0.17
  const { wood } = parts
  const tone = (at: number) =>
    shade(paint, 0.8 + chance(wall.from[0] + at, wall.from[1], 8) * 0.5)
  const upright = (s: number, y0: number, y1: number) =>
    wall.slab(
      wood,
      [Math.max(0, s - w / 2), Math.min(wall.length, s + w / 2)],
      [y0, y1],
      tone(s),
      {
        deep: 0.028,
        tile: SCAN_REPEATS_EVERY_M.wood,
      },
    )
  const level = (a: number, b: number, y0: number, y1: number, deep = 0.026) =>
    wall.slab(
      wood,
      [Math.max(0, a), Math.min(wall.length, b)],
      [y0, y1],
      tone(y0 + a),
      {
        deep,
        tile: SCAN_REPEATS_EVERY_M.wood,
        turned: true,
      },
    )
  const lean = (a: number, b: number, y0: number, y1: number) => {
    const thick = w * 1.15 * Math.sign(b - a)
    const points: Array<readonly [number, number]> = [
      [a, y0],
      [b - thick, y1],
      [b, y1],
      [a + thick, y0],
    ]
    wall.shape(wood, thick > 0 ? points : points.reverse(), tone(a), {
      out: 0.022,
      tile: SCAN_REPEATS_EVERY_M.wood,
    })
  }
  floors.forEach(([y0, floorTop], index) => {
    const y1 = index === floors.length - 1 ? top : floorTop
    const row = holes
      .filter((hole) => hole.y0 >= y0 - 0.01 && hole.y1 <= y1 + 0.01)
      .sort((a, b) => a.s0 - b.s0)
    if (row.some((hole) => hole.kind === 'shop')) return
    const foot = index ? y0 : 0.3
    level(0, wall.length, foot, foot + 0.2, index ? 0.07 : 0.03)
    level(0, wall.length, y1 - 0.18, y1, 0.034)
    // The ends of the floor beams carry the storey above.
    if (index)
      for (let s = 0.5; s < wall.length - 0.3; s += 0.98)
        wall.block(wood, s, y0 - 0.17, [0.17, 0.17, 0.1], tone(s))
    const fixed = [w / 2, wall.length - w / 2]
    row.forEach((hole) => fixed.push(hole.s0 - w / 2, hole.s1 + w / 2))
    fixed.sort((a, b) => a - b)
    const posts = fixed.flatMap((s, at) => {
      const next = fixed[at + 1]
      if (next === undefined) return [s]
      if (row.some((hole) => hole.s0 >= s && hole.s1 <= next)) return [s]
      const fields = Math.max(1, Math.round((next - s) / 1.4))
      return Array.from(
        { length: fields },
        (_, i) => s + ((next - s) * i) / fields,
      )
    })
    const [rail, high] = [foot + (y1 - foot) * 0.34, foot + (y1 - foot) * 0.7]
    posts.forEach((s, at) => {
      upright(s, foot + 0.2, y1 - 0.18)
      const next = posts[at + 1]
      if (next === undefined || next - s < 0.3) return
      const [a, b] = [s + w / 2, next - w / 2]
      const hole = row.find((one) => one.s0 >= s && one.s1 <= next)
      if (hole) {
        if (hole.kind === 'window')
          level(a, b, hole.y0 - w - 0.05, hole.y0 - 0.05)
        level(a, b, hole.y1, hole.y1 + w)
        return
      }
      const last = at === posts.length - 2
      if (at === 0 || last) lean(last ? a : b, last ? b : a, foot + 0.2, high)
      else level(a, b, rail, rail + w * 0.9)
      level(a, b, high, high + w * 0.9)
    })
  })
}

/** A striped awning on two arms. */
export function awning(parts: Parts, wall: Wall, pick: number) {
  const [first, second] = AWNINGS[pick % AWNINGS.length]
  const { trim } = parts
  const from = 0.4
  const to = wall.length - 0.4
  const stripes = Math.max(4, Math.round((to - from) / 0.24))
  const step = (to - from) / stripes
  for (let i = 0; i < stripes; i++) {
    const [a, b] = [from + i * step, from + (i + 1) * step]
    const paint = i % 2 ? first : second
    const top = [wall.at(a, 2.95, 0.1), wall.at(b, 2.95, 0.1)] as const
    const low = [wall.at(a, 2.5, 1.35), wall.at(b, 2.5, 1.35)] as const
    const hem = [wall.at(a, 2.3, 1.36), wall.at(b, 2.3, 1.36)] as const
    const tip = wall.at((a + b) / 2, 2.25, 1.36)
    trim.face([low[0], top[0], top[1], low[1]], paint)
    trim.face([low[1], top[1], top[0], low[0]], shade(paint, 0.5))
    trim.face([hem[0], low[0], low[1], hem[1], tip], paint)
    trim.face([tip, hem[1], low[1], low[0], hem[0]], shade(paint, 0.5))
  }
  wall.slab(trim, [from - 0.05, to + 0.05], [2.9, 3.04], ZINC, { deep: 0.16 })
  for (const s of [from + 0.3, to - 0.3])
    trim.bar(wall.at(s, 2.52, 0.05), wall.at(s, 2.5, 1.3), 0.035, ZINC)
}
