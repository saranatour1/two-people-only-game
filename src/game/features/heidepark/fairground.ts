import { Builder, shade, tint } from '../../outdoors/builder'
import type { Tint, Vec } from '../../outdoors/builder'
import { CENTRES, MIDDLE, PLATFORMS } from './layout'
import { PAINT, ball, railing, ring, striped, turned } from './parts'
import type { Parts } from './parts'
import {
  FREIFALL,
  HEIDEBAHN,
  KARUSSELL,
  KETTENFLIEGER,
  RIESENRAD,
  WILDWASSER,
  WINDJAMMER,
} from './rides'
import { GRAIN } from './steel'

const {
  oak,
  pale,
  white,
  cream,
  iron,
  red,
  gold,
  teal,
  heather,
  leaf,
  sand,
  steel,
  sky,
  orange,
} = PAINT
const FULL = Math.PI * 2
const near = ({ x, z }: { x: number; z: number }) => [
  x - MIDDLE.x,
  z - MIDDLE.z,
]
type Bulbs = Array<Vec>

const around = (count: number, r: number, turn = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * FULL + turn
    return { angle, x: Math.sin(angle) * r, z: Math.cos(angle) * r }
  })

export function freifallTower(parts: Parts, bulbs: Bulbs) {
  const { gloss, plain, stone } = parts
  const [x, z] = near(CENTRES.freifall)
  const { tower } = FREIFALL
  ring(stone, [x, 0.02, z], true, 0, 5.2, shade(sand, 0.8), 28)
  const wide = 0.98
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const
  const legs = corners.map(([a, b]) => [x + a * wide, z + b * wide] as const)
  for (const [px, pz] of legs)
    gloss.box([px, 0, pz], [0.3, tower, 0.3], 0, cream)
  const step = 2.2
  for (let y = 0, i = 0; y < tower - step; y += step, i++)
    legs.forEach(([ax, az], side) => {
      const [bx, bz] = legs[(side + 1) % 4]
      const isRight = (i + side) % 2
      gloss.bar(
        [isRight ? ax : bx, y, isRight ? az : bz],
        [isRight ? bx : ax, y + step, isRight ? bz : az],
        0.14,
        shade(cream, 0.9),
      )
      gloss.bar([ax, y, az], [bx, y, bz], 0.14, shade(cream, 0.9))
    })
  const top = tower
  turned(
    gloss,
    [x, top - 2, z],
    [x, top + 5.6, z],
    [
      [0, 1.2],
      [0.18, 3.2],
      [0.5, 3.2],
      [0.53, 3.7],
      [0.7, 2],
      [0.9, 0.5],
      [1, 0.14],
    ],
    (i) => [shade(orange, 0.62), orange, cream, shade(red, 0.8), red, red][i],
    8,
  )
  for (let i = 0; i < 6; i++)
    gloss.pipe(
      [x, top + 5.4 + i * 1.3, z],
      [x, top + 6.7 + i * 1.3, z],
      0.12,
      i % 2 ? white : red,
    )
  for (const { x: dx, z: dz } of around(8, 3.3, Math.PI / 8))
    for (const y of [top - 0.4, top + 1.6]) bulbs.push([x + dx, y, z + dz])
  bulbs.push([x, top + 13.3, z])
  for (let y = 6; y < tower - 3; y += 3.6)
    for (const [px, pz] of legs) bulbs.push([px, y, pz])
  const open = around(20, 5.6, FULL / 40).filter(({ angle }) => {
    const away = Math.abs(((angle + Math.PI) % FULL) - Math.PI)
    return away > 0.3
  })
  railing(
    plain,
    open.map(({ x: dx, z: dz }) => [x + dx, z + dz] as const),
    red,
    0.95,
  )
}

export function freifallRing() {
  const built = new Builder()
  const { r, pairs } = FREIFALL
  const seat = tint('#2a2f3c')
  for (const [y, paint, far] of [
    [0.02, orange, r + 0.2],
    [1.1, cream, r - 0.52],
  ] as const) {
    ring(built, [0, y + 0.16, 0], true, 1.55, far, paint, 28)
    ring(built, [0, y, 0], false, 1.55, far, shade(paint, 0.7), 28)
    built.pipe([0, y, 0], [0, y + 0.16, 0], far, shade(paint, 0.85), {
      sides: 28,
    })
  }
  for (const { angle } of around(pairs, r)) {
    for (const aside of [-0.23, 0.23]) {
      const turn = angle + (aside / pairs) * FULL
      const at = (out: number, y: number): Vec => [
        Math.sin(turn) * out,
        y,
        Math.cos(turn) * out,
      ]
      built.box(at(r - 0.42, 0.18), [0.62, 1.02, 0.18], turn, seat)
      built.box(at(r - 0.1, 0.14), [0.62, 0.07, 0.6], turn, shade(seat, 1.3))
      built.bar(at(r - 0.36, 1.16), at(r + 0.12, 0.42), 0.09, gold)
    }
    const mid = angle + FULL / pairs / 2
    built.bar(
      [Math.sin(mid) * 1.6, 0.1, Math.cos(mid) * 1.6],
      [Math.sin(mid) * (r - 0.55), 1.1, Math.cos(mid) * (r - 0.55)],
      0.12,
      red,
    )
  }
  return built.geometry()
}

export function riesenradStand(parts: Parts, bulbs: Bulbs) {
  const { gloss, wood, plain } = parts
  const [x, z] = near(CENTRES.riesenrad)
  const { hub, r } = RIESENRAD
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      gloss.pipe(
        [x + way * 5.2, 0, z + side * 2.4],
        [x, hub, z + side * 1.35],
        [0.3, 0.2],
        cream,
        { sides: 8 },
      )
      gloss.box([x + way * 5.2, 0, z + side * 2.4], [1.1, 0.34, 1.1], 0, sand)
    }
    for (const y of [4, 8.2]) {
      const half = 5.2 * (1 - y / hub)
      const out = 2.4 - (1.05 * y) / hub
      gloss.bar(
        [x - half, y, z + side * out],
        [x + half, y, z + side * out],
        0.18,
        cream,
      )
    }
    turned(
      gloss,
      [x, hub, z + side * 1.1],
      [x, hub, z + side * 1.75],
      [
        [0, 1.15],
        [0.4, 1.1],
        [0.8, 0.6],
        [1, 0],
      ],
      gold,
      14,
    )
  }
  const front = z - 3.4
  wood.box([x, 0, front], [9.4, 0.12, 3.6], 0, shade(pale, 0.8), GRAIN)
  railing(
    plain,
    [
      [x - 1.4, front - 1.8],
      [x - 4.7, front - 1.8],
      [x - 4.7, front + 1.8],
    ],
    teal,
    0.95,
  )
  railing(
    plain,
    [
      [x + 1.4, front - 1.8],
      [x + 4.7, front - 1.8],
      [x + 4.7, front + 1.8],
    ],
    teal,
    0.95,
  )
  bulbs.push([x, hub + r + 1.6, z])
}

export function riesenradWheel(bulbs: Bulbs) {
  const built = new Builder()
  const { r, count } = RIESENRAD
  const spokes = around(count, r)
  const flip = (angle: number, out: number, z: number): Vec => [
    Math.sin(angle) * out,
    -Math.cos(angle) * out,
    z,
  ]
  for (const z of [-1.15, 1.15]) {
    for (let i = 0; i < count * 3; i++) {
      const [a, b] = [i, i + 1].map((n) => (n / (count * 3)) * FULL)
      built.pipe(flip(a, r, z), flip(b, r, z), 0.13, red)
      built.pipe(flip(a, r * 0.62, z), flip(b, r * 0.62, z), 0.08, white)
      bulbs.push(flip(a, r + 0.16, z))
    }
    spokes.forEach(({ angle }, i) => {
      built.pipe(flip(angle, 0.4, z * 0.8), flip(angle, r, z), 0.09, white)
      const next = angle + FULL / count
      built.bar(
        flip(angle, r * 0.62, z),
        flip(i % 2 ? next : angle - FULL / count, r, z),
        0.07,
        shade(red, 1.1),
      )
      for (const share of [0.25, 0.5, 0.75])
        bulbs.push(flip(angle, r * share, z * 1.08))
    })
  }
  for (const { angle } of spokes)
    built.pipe(flip(angle, r, -1.15), flip(angle, r, 1.15), 0.09, steel)
  turned(
    built,
    [0, 0, -1.5],
    [0, 0, 1.5],
    [
      [0, 0.7],
      [0.2, 0.55],
      [0.8, 0.55],
      [1, 0.7],
    ],
    gold,
    14,
  )
  return built.geometry()
}

const GONDOLAS = ['#b03a30', '#d9a441', '#2b7f84', '#7a3f73']
export function gondola(index: number) {
  const built = new Builder()
  const paint = tint(GONDOLAS[index % GONDOLAS.length])
  const y = -RIESENRAD.hangs
  turned(
    built,
    [0, y, 0],
    [0, y + 0.95, 0],
    [
      [0, 0.5],
      [0.12, 0.86],
      [0.7, 1.02],
      [0.92, 1.06],
      [1, 1.02],
    ],
    (i) => (i === 2 ? cream : paint),
    14,
  )
  turned(
    built,
    [0, y + 0.95, 0],
    [0, y + 0.3, 0],
    [
      [0, 1.02],
      [1, 0.8],
    ],
    shade(paint, 0.6),
    14,
  )
  ring(built, [0, y + 0.3, 0], true, 0, 0.86, shade(oak, 1.1), 14)
  for (const side of [-1, 1])
    built.box([0, y + 0.3, side * 0.62], [1.2, 0.1, 0.34], 0, pale)
  for (const { x, z } of around(4, 0.94, Math.PI / 4))
    built.pipe([x, y + 0.9, z], [x * 0.96, -0.1, z * 0.96], 0.035, cream)
  striped(
    built,
    [0, -0.12, 0],
    [
      [1.24, 0],
      [0.8, 0.34],
      [0.12, 0.55],
    ],
    [paint, cream],
    { sides: 16 },
  )
  built.pipe([0, 0, -1.2], [0, 0, 1.2], 0.06, steel)
  return built.geometry()
}

export function kettenfliegerBase(parts: Parts) {
  const { stone, plain, wood } = parts
  const [x, z] = near(CENTRES.kettenflieger)
  ring(stone, [x, 0.02, z], true, 0, 7.4, shade(sand, 0.95), 32)
  turned(
    stone,
    [x, 0, z],
    [x, 1.1, z],
    [
      [0, 2],
      [0.45, 2],
      [0.45, 1.55],
      [1, 1.5],
      [1, 0],
    ],
    sand,
    12,
  )
  const ruins = around(9, 9.3, 0.5)
  ruins.forEach(({ x: dx, z: dz, angle }, i) => {
    if (Math.abs(angle - Math.PI) < 0.42) return
    const high = [2.8, 1.2, 3.4, 0.8, 2.1, 3, 1.5, 3.2, 2.4][i]
    stone.box([x + dx, 0, z + dz], [0.9, 0.3, 0.9], angle, shade(sand, 0.85))
    stone.pipe(
      [x + dx, 0.3, z + dz],
      [x + dx, high, z + dz],
      [0.36, 0.3],
      sand,
      {
        sides: 9,
      },
    )
    if (high > 2.7)
      stone.box([x + dx, high, z + dz], [0.86, 0.26, 0.86], angle, sand)
    else ring(stone, [x + dx, high, z + dz], true, 0, 0.32, shade(sand, 0.8), 9)
  })
  const fence = around(28, 8.4, FULL / 56).filter(
    ({ angle }) => Math.abs(angle - Math.PI) > 0.22,
  )
  const cut = fence.findIndex(({ angle }) => angle > Math.PI)
  const line = [...fence.slice(cut), ...fence.slice(0, cut)]
  railing(
    plain,
    line.map(({ x: dx, z: dz }) => [x + dx, z + dz] as const),
    shade(teal, 0.9),
    0.9,
  )
  for (const side of [-1, 1])
    wood.box([x + side * 1.4, 0, z - 8.9], [0.22, 3.1, 0.22], 0, oak, GRAIN)
}

export function kettenfliegerPole() {
  const built = new Builder()
  turned(
    built,
    [0, -5.8, 0],
    [0, 0.4, 0],
    [
      [0, 1.15],
      [0.3, 1.05],
      [0.34, 1.25],
      [0.4, 0.95],
      [0.9, 0.85],
      [1, 1.4],
    ],
    (i) => [teal, gold, gold, cream, gold][i],
    12,
  )
  for (const { angle } of around(12, 1)) {
    const at = (r: number, y: number): Vec => [
      Math.sin(angle) * r,
      y,
      Math.cos(angle) * r,
    ]
    built.box(at(1, -2.9), [0.24, 2.2, 0.05], angle, red)
  }
  return built.geometry()
}

export function kettenfliegerTop(bulbs: Bulbs) {
  const built = new Builder()
  const { r, pairs } = KETTENFLIEGER
  const out = r + 0.75
  striped(
    built,
    [0, 0.6, 0],
    [
      [out, 0],
      [out * 0.94, 0.9],
      [out * 0.74, 2],
      [out * 0.44, 2.9],
      [0.5, 3.4],
    ],
    [orange, cream, teal, cream],
    { sides: 24 },
  )
  turned(
    built,
    [0, 3.9, 0],
    [0, 6.3, 0],
    [
      [0, 0.6],
      [0.15, 0.7],
      [0.3, 0.3],
      [0.5, 0.5],
      [0.7, 0.2],
      [1, 0],
    ],
    gold,
    10,
  )
  ring(built, [0, 0.1, 0], false, 0.8, out, shade(cream, 0.85), 24)
  for (const { angle } of around(24, out)) {
    const [a, b] = [angle, angle + FULL / 24]
    const at = (turn: number, y: number, grow = 0): Vec => [
      Math.sin(turn) * (out + grow),
      y,
      Math.cos(turn) * (out + grow),
    ]
    const middle = (a + b) / 2
    built.facing(
      [Math.sin(middle), 0, Math.cos(middle)],
      [at(a, 0.62), at(b, 0.62), at(b, 0), at(middle, -0.34), at(a, 0)],
      Math.round((angle / FULL) * 24) % 2 ? red : gold,
    )
    bulbs.push(at(a, 0.7, 0.05))
    bulbs.push([Math.sin(a) * out * 0.74, 2.66, Math.cos(a) * out * 0.74])
  }
  for (const { angle } of around(pairs, r))
    built.bar(
      [Math.sin(angle) * 0.6, 0, Math.cos(angle) * 0.6],
      [Math.sin(angle) * (r + 0.3), 0.06, Math.cos(angle) * (r + 0.3)],
      0.16,
      gold,
    )
  return built.geometry()
}

export function chair() {
  const built = new Builder()
  const { chain } = KETTENFLIEGER
  for (const x of [-0.37, 0.37]) {
    built.box([x, -0.06, 0], [0.62, 0.07, 0.6], 0, red)
    built.box([x, 0, -0.32], [0.62, 0.52, 0.07], 0, red)
    for (const side of [-0.32, 0.32]) {
      built.bar([x + side, 0.3, -0.3], [x + side, 0.3, 0.3], 0.05, gold)
      for (const z of [-0.3, 0.3])
        built.bar(
          [x + side, z < 0 ? 0.5 : 0.3, z],
          [x + side * 0.9, chain, z * 0.4],
          0.022,
          steel,
        )
    }
    built.bar([x - 0.3, 0.32, 0.3], [x + 0.3, 0.32, 0.3], 0.05, gold)
  }
  return built.geometry()
}

export function windjammerStand(parts: Parts, bulbs: Bulbs) {
  const { gloss, wood, plain, stone } = parts
  const [x, z] = near(CENTRES.windjammer)
  const { hub } = WINDJAMMER
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      const foot: Vec = [x + side * 2.3, 0, z + way * 5.2]
      gloss.pipe(foot, [x + side * 1.9, hub, z], [0.32, 0.24], heather, {
        sides: 8,
      })
      stone.box(foot, [1, 0.4, 1], 0, sand)
      for (const share of [0.25, 0.5, 0.75])
        bulbs.push([x + side * 2.55, hub * share, z + way * 5.2 * (1 - share)])
    }
    gloss.bar(
      [x + side * 2.15, 3.6, z - 3.4],
      [x + side * 2.15, 3.6, z + 3.4],
      0.2,
      shade(heather, 1.2),
    )
    ball(gloss, [x + side * 2.05, hub, z], 0.62, gold, 10)
    wood.box([x + side * 3.4, 0, z], [1.8, 0.8, 6.4], 0, shade(oak, 1.1), GRAIN)
    for (const step of [0, 1])
      wood.box(
        [x + side * (4.5 + step * 0.4), 0, z],
        [0.42, 0.53 - step * 0.26, 2],
        0,
        shade(oak, 1.25),
        GRAIN,
      )
  }
  gloss.pipe([x - 2.2, hub, z], [x + 2.2, hub, z], 0.24, gold, { sides: 10 })
  for (const side of [-1, 1])
    railing(
      plain,
      [
        [x + side * 3, z + 6.6],
        [x + side * 5.6, z + 6.6],
        [x + side * 5.6, z + 1.6],
      ],
      gold,
      0.95,
    )
  railing(
    plain,
    [
      [x - 5.6, z - 1.6],
      [x - 5.6, z - 6.6],
      [x + 5.6, z - 6.6],
      [x + 5.6, z - 1.6],
    ],
    gold,
    0.95,
  )
}

export function ship() {
  const built = new Builder()
  const { hangs } = WINDJAMMER
  const low = -hangs - 0.95
  const long = 5.7
  const steps = 14
  const at = (n: number, side: number, y: number): Vec => {
    const share = n / steps
    const wide = 1.45 * (1 - Math.abs(share) ** 3.2) + 0.06
    const lift = share ** 2 * 1.75 + Math.max(0, Math.abs(share) - 0.72) * 3.4
    return [
      side * wide * (0.5 + y * 0.5),
      low + lift * (0.3 + y * 0.7) + y * 1.45,
      share * long,
    ]
  }
  for (let n = -steps; n < steps; n++)
    for (const side of [-1, 1]) {
      const planks = 5
      for (let i = 0; i < planks; i++) {
        const [a, b] = [i / planks, (i + 1) / planks]
        const paint =
          i === planks - 1
            ? gold
            : i === 2
              ? red
              : shade(oak, 1 + (i % 2) * 0.16)
        const corners = [
          at(n, side, a),
          at(n + 1, side, a),
          at(n + 1, side, b),
          at(n, side, b),
        ]
        built.facing([side, 0, 0], corners, paint)
        built.facing([-side, 0, 0], corners, shade(oak, 0.8))
      }
      built.facing(
        [0, 1, 0],
        [
          at(n, side, 0.45),
          at(n + 1, side, 0.45),
          [0, at(n + 1, 0, 0.45)[1], at(n + 1, 0, 0)[2]],
          [0, at(n, 0, 0.45)[1], at(n, 0, 0)[2]],
        ],
        shade(pale, 0.7),
      )
      built.facing(
        [0, -1, 0],
        [
          at(n, side, 0),
          at(n + 1, side, 0),
          [0, at(n + 1, 0, 0)[1], at(n + 1, 0, 0)[2]],
          [0, at(n, 0, 0)[1], at(n, 0, 0)[2]],
        ],
        shade(oak, 0.7),
      )
    }
  for (const way of [-1, 1]) {
    const prow = at(steps * way, 0, 1)
    built.pipe(
      prow,
      [0, prow[1] + 1.15, prow[2] + way * 0.5],
      [0.2, 0.13],
      gold,
    )
    ball(built, [0, prow[1] + 1.35, prow[2] + way * 0.66], 0.36, gold, 8)
    for (const side of [-1, 1])
      for (const z of [1.1, 3.5])
        built.pipe(
          [side * 1.32, low + 1.5, z * way],
          [side * 0.9, 0, 0],
          0.1,
          cream,
        )
  }
  built.pipe([0, 0, 0], [0, 2.4, 0], [0.16, 0.08], oak)
  for (let row = 0; row < WINDJAMMER.rows; row++) {
    const along = row < 4 ? -4 + row * 0.95 : 4 - (7 - row) * 0.95
    const y = -hangs + along ** 2 * 0.055
    const back = along < 0 ? -0.42 : 0.42
    built.box([0, y - 0.02, along + back], [1.66, 0.62, 0.1], 0, red)
    built.box(
      [0, y - 0.1, along + back * 0.4],
      [1.6, 0.1, 0.5],
      0,
      shade(red, 0.8),
    )
  }
  return built.geometry()
}

export function karussellBase(parts: Parts) {
  const { stone, plain } = parts
  const [x, z] = near(CENTRES.karussell)
  ring(stone, [x, 0.015, z], true, 0, 6.9, shade(sand, 0.9), 32)
  const fence = around(24, 6.6, FULL / 48).filter(
    ({ angle }) => Math.abs(angle - Math.PI / 2) > 0.2,
  )
  const cut = fence.findIndex(({ angle }) => angle > Math.PI / 2)
  railing(
    plain,
    [...fence.slice(cut), ...fence.slice(0, cut)].map(
      ({ x: dx, z: dz }) => [x + dx, z + dz] as const,
    ),
    red,
    0.85,
  )
}

export function karussellDeck(bulbs: Bulbs) {
  const built = new Builder()
  const { outer, pairs } = KARUSSELL
  const r = outer + 0.85
  ring(
    built,
    [0, 0.3, 0],
    true,
    0,
    r,
    (i) => (i % 2 ? pale : shade(pale, 0.86)),
    30,
  )
  built.pipe([0, 0.05, 0], [0, 0.3, 0], r, red, { sides: 30 })
  turned(
    built,
    [0, 0.3, 0],
    [0, 4.5, 0],
    [
      [0, 1.7],
      [0.1, 1.7],
      [0.14, 1.45],
      [0.86, 1.45],
      [0.9, 1.75],
      [1, 1.75],
    ],
    (i) => [gold, gold, cream, gold, gold][i],
    10,
  )
  for (const { angle } of around(10, 1, Math.PI / 10)) {
    const at: Vec = [Math.sin(angle) * 1.39, 1.2, Math.cos(angle) * 1.39]
    built.box(at, [0.62, 1.9, 0.08], angle, sky)
    built.box([at[0], 1.12, at[2]], [0.74, 2.06, 0.04], angle, gold)
  }
  striped(
    built,
    [0, 4.5, 0],
    [
      [r + 0.35, 0],
      [r * 0.62, 1.15],
      [0.5, 2.1],
    ],
    [red, cream],
    { sides: 30 },
  )
  turned(
    built,
    [0, 6.6, 0],
    [0, 8.2, 0],
    [
      [0, 0.55],
      [0.2, 0.6],
      [0.45, 0.2],
      [0.6, 0.34],
      [1, 0],
    ],
    gold,
    10,
  )
  ring(built, [0, 4.42, 0], false, 1.6, r + 0.3, shade(cream, 0.9), 30)
  for (const { angle } of around(30, r)) {
    const out = r + 0.36
    const at = (turn: number, y: number): Vec => [
      Math.sin(turn) * out,
      y,
      Math.cos(turn) * out,
    ]
    const [a, b] = [angle, angle + FULL / 30]
    const middle = (a + b) / 2
    built.facing(
      [Math.sin(middle), 0, Math.cos(middle)],
      [at(a, 4.95), at(b, 4.95), at(b, 4.35), at(middle, 4.05), at(a, 4.35)],
      Math.round((angle / FULL) * 30) % 2 ? cream : red,
    )
    bulbs.push(at(a, 4.98))
    if (Math.round((angle / FULL) * 30) % 3 === 0)
      bulbs.push([Math.sin(a) * r * 0.62, 5.72, Math.cos(a) * r * 0.62])
  }
  for (const { angle } of around(pairs, 1))
    for (const far of [KARUSSELL.inner, KARUSSELL.outer])
      built.pipe(
        [Math.sin(angle) * far, 0.3, Math.cos(angle) * far],
        [Math.sin(angle) * far, 4.45, Math.cos(angle) * far],
        0.045,
        gold,
      )
  return built.geometry()
}

export function horse() {
  const built = new Builder()
  const y = -0.26
  turned(
    built,
    [0, y, -0.58],
    [0, y + 0.04, 0.56],
    [
      [0, 0.05],
      [0.12, 0.23],
      [0.4, 0.24],
      [0.75, 0.25],
      [0.95, 0.16],
      [1, 0.04],
    ],
    white,
    10,
  )
  built.pipe([0, y + 0.08, 0.42], [0, y + 0.58, 0.74], [0.17, 0.1], white, {
    sides: 8,
  })
  turned(
    built,
    [0, y + 0.66, 0.66],
    [0, y + 0.42, 1.06],
    [
      [0, 0.04],
      [0.2, 0.13],
      [0.6, 0.1],
      [1, 0.06],
    ],
    white,
    8,
  )
  const legs: ReadonlyArray<readonly [number, number, number]> = [
    [0.13, 0.36, 0.34],
    [-0.13, 0.4, 0.18],
    [0.13, -0.42, -0.24],
    [-0.13, -0.4, -0.36],
  ]
  for (const [x, z, kick] of legs) {
    const knee: Vec = [x, y - 0.32, z + kick * 0.5]
    built.pipe([x, y - 0.08, z], knee, [0.085, 0.055], white)
    built.pipe(
      knee,
      [x, y - 0.62, z + kick * 1.1 - 0.06],
      [0.055, 0.045],
      white,
    )
    ball(built, [x, y - 0.64, z + kick * 1.1 - 0.06], 0.065, iron, 6)
  }
  for (let i = 0; i < 6; i++)
    ball(
      built,
      [0, y + 0.3 + i * 0.075, 0.34 + i * 0.05],
      [0.055, 0.1, 0.055],
      gold,
      6,
    )
  built.pipe([0, y + 0.08, -0.56], [0, y - 0.36, -0.78], [0.08, 0.02], gold)
  built.box([0, y + 0.2, -0.06], [0.44, 0.07, 0.5], 0, red)
  built.box([0, y + 0.24, -0.3], [0.38, 0.14, 0.08], 0, gold)
  for (const side of [-1, 1])
    built.box([side * 0.24, y - 0.08, -0.04], [0.04, 0.3, 0.36], 0, red)
  return built.geometry()
}

const wheel = (
  built: Builder,
  x: number,
  y: number,
  z: number,
  r: number,
  paint: Tint,
) => {
  turned(
    built,
    [x - 0.05, y, z],
    [x + 0.05, y, z],
    [
      [0, 0],
      [0.01, r],
      [0.99, r],
      [1, 0],
    ],
    paint,
    10,
  )
}

export function locomotive(bulbs: Bulbs) {
  const built = new Builder()
  const green = tint('#2f5b45')
  built.box([0, 0.34, 0], [1.24, 0.22, 4], 0, red)
  turned(
    built,
    [0, 1.06, -0.5],
    [0, 1.06, 1.9],
    [
      [0, 0.52],
      [0.96, 0.52],
      [0.98, 0.42],
      [1, 0],
    ],
    green,
    14,
  )
  for (const z of [0.1, 0.8, 1.5])
    turned(
      built,
      [0, 1.06, z - 0.04],
      [0, 1.06, z + 0.04],
      [
        [0, 0.54],
        [1, 0.54],
      ],
      gold,
      14,
    )
  turned(
    built,
    [0, 1.5, 1.45],
    [0, 2.3, 1.45],
    [
      [0, 0.14],
      [0.6, 0.15],
      [0.8, 0.3],
      [1, 0.26],
      [1, 0],
    ],
    iron,
    10,
  )
  ball(built, [0, 1.6, 0.6], [0.22, 0.24, 0.22], gold, 10)
  built.box([0, 0.56, -1.2], [1.3, 0.8, 1.4], 0, green)
  for (const x of [-0.58, 0.58])
    for (const z of [-1.82, -0.58])
      built.box([x, 1.36, z], [0.1, 1.05, 0.1], 0, green)
  built.box([0, 2.4, -1.2], [1.6, 0.1, 1.7], 0, red)
  built.box([0, 2.5, -1.2], [1.1, 0.08, 1.3], 0, shade(red, 1.2))
  for (const x of [-0.62, 0.62]) {
    for (const z of [-0.2, 0.62, 1.42]) wheel(built, x, 0.32, z, 0.3, iron)
    wheel(built, x, 0.32, -1.5, 0.28, iron)
    built.bar([x * 1.12, 0.36, -0.2], [x * 1.12, 0.36, 1.42], 0.07, steel)
  }
  built.box([0, 0.22, 2.05], [1.2, 0.2, 0.16], 0, gold)
  for (const x of [-0.34, 0.34]) {
    built.pipe([x, 0.72, 1.9], [x, 0.72, 2.08], 0.14, gold, { sides: 8 })
    bulbs.push([x, 0.72, 2.1])
  }
  return built.geometry()
}

export function wagon(index: number) {
  const built = new Builder()
  const paint = [heather, gold, teal][index % 3]
  const long = HEIDEBAHN.wagon - 0.5
  built.box([0, 0.36, 0], [1.6, 0.2, long], 0, iron)
  built.box([0, 0.54, 0], [1.62, 0.08, long], 0, shade(oak, 1.2))
  for (const x of [-0.8, 0.8]) {
    built.box([x, 0.56, 0], [0.07, 0.5, long], 0, paint)
    built.box([x, 1.04, 0], [0.1, 0.06, long], 0, cream)
    for (const z of [-2.35, -0.8, 0.75, 2.35])
      built.box([x, 1.04, z], [0.08, 1.22, 0.08], 0, cream)
    for (const z of [-1.6, 1.6]) wheel(built, x * 0.8, 0.26, z, 0.26, iron)
  }
  for (const z of [-long / 2, long / 2])
    built.box([0, 0.56, z], [1.62, 0.6, 0.07], 0, paint)
  for (let row = 0; row < 3; row++) {
    const z = 1.45 - row * 1.5
    built.box([0, 0.6, z - 0.4], [1.5, 0.62, 0.09], 0, shade(oak, 1.3))
    built.box([0, 0.56, z - 0.1], [1.5, 0.08, 0.5], 0, shade(oak, 1.4))
  }
  const ribs = 10
  for (let i = 0; i < ribs; i++) {
    const [a, b] = [i / ribs, (i + 1) / ribs].map((n) => n * long - long / 2)
    const at = (z: number, side: number, up: number): Vec => [side, up, z]
    const roof = [
      [-0.98, 2.2],
      [-0.55, 2.42],
      [0.55, 2.42],
      [0.98, 2.2],
    ] as const
    for (let n = 1; n < roof.length; n++) {
      const [[x0, y0], [x1, y1]] = [roof[n - 1], roof[n]]
      const corners = [
        at(a, x0, y0),
        at(b, x0, y0),
        at(b, x1, y1),
        at(a, x1, y1),
      ]
      const stripe = i % 2 ? cream : paint
      built.facing([0, 1, 0], corners, stripe)
      built.facing([0, -1, 0], corners, shade(stripe, 0.7))
    }
  }
  return built.geometry()
}

export function halts(parts: Parts, bulbs: Bulbs) {
  const { wood, tiles, plain } = parts
  for (const area of [PLATFORMS.heidebahnWest, PLATFORMS.heidebahnEast]) {
    const [x, z] = near(area)
    wood.box([x, 0, z], [area.w, 0.12, area.d], 0, shade(pale, 0.75), GRAIN)
    plain.box([x - area.w / 2 + 0.14, 0.12, z], [0.16, 0.02, area.d], 0, gold)
    const shelter = area.d / 2 - 1.6
    for (const dz of [-shelter, 0, shelter]) {
      wood.box([x + 0.5, 0, z + dz], [0.2, 3, 0.2], 0, oak, GRAIN)
      for (const way of [-1, 1])
        wood.bar(
          [x + 0.5, 2.3, z + dz],
          [x + 0.5 + way * 0.9, 2.9, z + dz],
          0.12,
          oak,
        )
      bulbs.push([x + 0.5, 2.62, z + dz + 0.3])
    }
    for (const side of [-1, 1]) {
      const [low, high]: [Vec, Vec] = [
        [x + 0.5 + side * 1.8, 2.8, z - area.d / 2],
        [x + 0.5, 3.6, z - area.d / 2],
      ]
      const to = (at: Vec): Vec => [at[0], at[1], z + area.d / 2]
      const corners = [low, to(low), to(high), high]
      tiles.facing([0, 1, 0], corners, white, (_, i) => [
        i === 1 || i === 2 ? area.d / 2.2 : 0,
        i > 1 ? 1 : 0,
      ])
      wood.facing(
        [0, -1, 0],
        corners.map(([px, y, pz]) => [px, y - 0.06, pz] as const),
        shade(oak, 0.8),
      )
    }
    bench(parts, x + 1, z - 3, -Math.PI / 2)
    bench(parts, x + 1, z + 3, -Math.PI / 2)
  }
}

export function bench(
  { wood, plain }: Parts,
  x: number,
  z: number,
  turn: number,
) {
  const at = (aside: number, y: number, ahead: number): Vec => [
    x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
    y,
    z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
  ]
  for (const side of [-0.62, 0.62]) {
    plain.box(at(side, 0, 0), [0.07, 0.42, 0.44], turn, iron)
    plain.bar(at(side, 0.4, -0.2), at(side, 0.86, -0.3), 0.06, iron)
  }
  for (const ahead of [-0.14, 0.02, 0.18])
    wood.bar(
      at(-0.8, 0.44, ahead),
      at(0.8, 0.44, ahead),
      0.12,
      shade(pale, 0.8),
    )
  for (const y of [0.6, 0.78])
    wood.bar(at(-0.8, y, -0.27), at(0.8, y, -0.27), 0.11, shade(pale, 0.8))
}

export function wildwasserDock(parts: Parts, bulbs: Bulbs) {
  const { wood, stone, tiles } = parts
  const area = PLATFORMS.wildwasser
  const [x, z] = near(area)
  wood.box([x, 0, z], [area.w, 0.12, area.d], 0, shade(pale, 0.8), GRAIN)
  for (const dx of [-area.w / 2 + 0.2, area.w / 2 - 0.2])
    for (const dz of [-area.d / 2 + 0.2, area.d / 2 - 0.2]) {
      wood.pipe([x + dx, 0, z + dz], [x + dx, 3.1, z + dz], 0.15, oak)
      bulbs.push([x + dx, 2.5, z + dz + 0.2])
    }
  for (const side of [-1, 1]) {
    const low = (end: number): Vec => [
      x + end * (area.w / 2 + 0.5),
      2.9,
      z + side * (area.d / 2 + 0.6),
    ]
    const high = (end: number): Vec => [x + end * (area.w / 2 + 0.5), 4.5, z]
    const corners = [low(-1), low(1), high(1), high(-1)]
    tiles.facing([0, 1, 0], corners, tint('#b88a5c'), (_, i) => [
      i === 1 || i === 2 ? 5 : 0,
      i > 1 ? 1.4 : 0,
    ])
    wood.facing(
      [0, -1, 0],
      corners.map(([px, y, pz]) => [px, y - 0.08, pz] as const),
      shade(oak, 0.8),
    )
  }
  const wheelAt: Vec = [x - 9.5, 2.1, z - 4.2]
  for (const aside of [-0.5, 0.5])
    for (let i = 0; i < 12; i++) {
      const [a, b] = [i, i + 1].map((n) => (n / 12) * FULL)
      const at = (angle: number, r: number): Vec => [
        wheelAt[0] + Math.sin(angle) * r,
        wheelAt[1] + Math.cos(angle) * r,
        wheelAt[2] + aside,
      ]
      wood.bar(at(a, 2), at(b, 2), 0.14, oak)
      if (i % 2) wood.bar(at(a, 0), at(a, 2), 0.1, oak)
      if (aside > 0)
        wood.bar(
          at(a, 2),
          [at(a, 2)[0], at(a, 2)[1], wheelAt[2] - 0.5],
          0.2,
          pale,
        )
    }
  for (const side of [-1, 1])
    stone.box(
      [wheelAt[0], 0, wheelAt[2] + side * 0.95],
      [0.7, 2.2, 0.4],
      0,
      sand,
      1.4,
    )
}

export function raft() {
  const built = new Builder()
  const { r } = WILDWASSER
  const rubber = tint('#c9632d')
  const out = r + 0.42
  for (let i = 0; i < 18; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / 18) * FULL)
    built.pipe(
      [Math.sin(a) * out, 0.14, Math.cos(a) * out],
      [Math.sin(b) * out, 0.14, Math.cos(b) * out],
      0.2,
      i % 6 < 3 ? rubber : cream,
    )
  }
  ring(built, [0, 0.12, 0], true, 0, out, shade(steel, 0.7), 18)
  for (const { angle, x, z } of around(6, r + 0.12, FULL / 12)) {
    built.box([x, 0.12, z], [0.74, 0.56, 0.14], angle, shade(leaf, 0.9))
  }
  built.pipe([0, 0.12, 0], [0, 0.6, 0], 0.07, steel)
  for (let i = 0; i < 10; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / 10) * FULL)
    built.pipe(
      [Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3],
      [Math.sin(b) * 0.3, 0.6, Math.cos(b) * 0.3],
      0.035,
      steel,
    )
  }
  return built.geometry()
}
