import { shade, tint } from '../../outdoors/builder.ts'
import type { Vec } from '../../outdoors/builder'
import { WATERS } from '../../../../convex/lib/fishing.ts'
import type { Water } from '../../../../convex/lib/fishing'
import { from, middleOf } from '../fishing/places.ts'
import {
  FOUNTAINS,
  GATE,
  HEAD,
  HEAD_LIFT_M,
  MIDDLE,
  isWet,
  seededDice,
} from './layout.ts'
import { PAINT, TILE, ball, ring, striped, turned, windowAt } from './parts.ts'
import type { Parts } from './parts'
import { BALLOONS, BUNTING_POLES, RIDE_SIGNS, signPosts } from './solid.ts'
import { GRAIN } from './steel.ts'

const { oak, pale, white, cream, iron, red, gold, teal, heather, leaf, sand } =
  PAINT
const near = <T extends { x: number; z: number }>(at: T) => ({
  ...at,
  x: at.x - MIDDLE.x,
  z: at.z - MIDDLE.z,
})
type Bulbs = Array<Vec>

const UPPER = { low: 5.5, high: 8.3, deep: 4.4 }
export function gateTop(parts: Parts, bulbs: Bulbs) {
  const { plaster, wood, tiles, brick, plain, gloss } = parts
  const { x, z } = near(GATE)
  const half = GATE.half + 0.5
  const { low, high, deep } = UPPER
  const tall = high - low
  plaster.box([x, low, z], [deep, tall, half * 2], 0, cream, TILE.plaster)
  wood.box(
    [x, low - 0.26, z],
    [deep + 0.5, 0.26, half * 2 + 0.3],
    0,
    oak,
    GRAIN,
  )
  for (const side of [-1, 1]) {
    const out = x + side * (deep / 2 + 0.03)
    const beam = (a: [number, number], b: [number, number], thick = 0.2) =>
      wood.bar(
        [out, low + a[1], z + a[0]],
        [out, low + b[1], z + b[0]],
        thick,
        oak,
      )
    for (const y of [0.05, tall * 0.42, tall - 0.08])
      beam([-half, y], [half, y])
    const count = 10
    for (let i = 0; i <= count; i++) {
      const at = (i / count) * half * 2 - half
      beam([at, 0], [at, tall])
      if (i === count) continue
      const next = ((i + 1) / count) * half * 2 - half
      if (i % 3 === 0) beam([at, 0], [next, tall * 0.42], 0.15)
      if (i % 3 === 2) beam([next, 0], [at, tall * 0.42], 0.15)
      if (i % 2) {
        const middle = (at + next) / 2
        windowAt(
          parts,
          [out + side * 0.06, low + tall * 0.47, z + middle],
          [0.86, 1.2],
          (side * Math.PI) / 2,
        )
      }
    }
    for (const way of [-1, 1]) {
      brick.box(
        [x + side * (deep / 2 - 0.3), 0, z + way * half],
        [0.7, low, 0.8],
        0,
        white,
        TILE.brick,
      )
      for (let i = 0; i < 7; i++) {
        const [a, b] = [i, i + 1].map((n) => (n / 7) * (Math.PI / 2))
        const arch = (angle: number): Vec => [
          x + side * (deep / 2 - 0.3),
          3.9 + Math.sin(angle) * 1.35,
          z + way * (half - 0.35 - (1 - Math.cos(angle)) * 2.2),
        ]
        brick.bar(arch(a), arch(b), 0.42, shade(white, 1.05))
      }
    }
  }
  const eave = deep / 2 + 0.7
  const ridge = 3
  for (const side of [-1, 1]) {
    const corners: Array<Vec> = [
      [x + side * eave, high - 0.2, z - half - 0.5],
      [x + side * eave, high - 0.2, z + half + 0.5],
      [x, high + ridge, z + half - 0.6],
      [x, high + ridge, z - half + 0.6],
    ]
    tiles.facing([0, 1, 0], corners, white, (_, i) => [
      i === 1 || i === 2 ? (half * 2) / TILE.roof : 0,
      i > 1 ? 1.9 : 0,
    ])
    tiles.facing(
      [0, 0.4, side],
      [
        [x - eave, high - 0.2, z + side * (half + 0.5)],
        [x + eave, high - 0.2, z + side * (half + 0.5)],
        [x, high + ridge, z + side * (half - 0.6)],
      ],
      white,
      ([px, y]) => [px / TILE.roof, y / TILE.roof],
    )
  }
  wood.box(
    [x, high - 0.26, z],
    [eave * 2, 0.1, half * 2 + 1],
    0,
    shade(oak, 0.8),
  )
  const roof = tint('#7c2f2c')
  for (const [aside, r, tip] of [
    [-half * 0.72, 0.95, 5.4],
    [0, 1.35, 8],
    [half * 0.72, 0.95, 5.4],
  ]) {
    const at: Vec = [x, high + ridge - 1.4, z + aside]
    plaster.pipe(at, [x, at[1] + 1.9, z + aside], r, cream, { sides: 8 })
    for (const { y } of [{ y: 0.9 }, { y: 1.86 }])
      wood.pipe(
        [x, at[1] + y, z + aside],
        [x, at[1] + y + 0.16, z + aside],
        r + 0.08,
        oak,
        { sides: 8 },
      )
    turned(
      parts.gloss,
      [x, at[1] + 1.95, z + aside],
      [x, at[1] + 1.95 + tip, z + aside],
      [
        [0, r * 1.5],
        [0.12, r * 1.05],
        [0.45, r * 0.62],
        [1, 0],
      ],
      roof,
      8,
    )
    const top = at[1] + 1.95 + tip
    ball(gloss, [x, top + 0.1, z + aside], 0.18, gold, 7)
    gloss.bar([x, top, z + aside], [x, top + 1.5, z + aside], 0.06, iron)
    const flag: Array<Vec> = [
      [x, top + 1.5, z + aside],
      [x + 0.95, top + 1.2, z + aside + 0.12],
      [x, top + 0.85, z + aside],
    ]
    plain.face(flag, aside ? heather : gold)
    plain.face([...flag].reverse(), aside ? heather : gold)
  }
  for (let i = 0; i <= 12; i++)
    for (const side of [-1, 1])
      bulbs.push([
        x + side * (deep / 2 + 0.36),
        low - 0.34,
        z - half + (i / 12) * half * 2,
      ])
}

type Has = (at: { x: number }) => boolean
const DECK = { wide: 4.4, deep: 1.3, planks: 9, high: 0.035 }
const REEDS = { from: 2.7, wide: 2.6, count: 34 }
const reed = tint('#7d8f4a')
const cattail = tint('#6b4326')
export function fishingDecks({ wood, plain }: Parts, has: Has) {
  const lakes = WATERS.filter(({ lake }: Water) => lake)
  for (const water of lakes) {
    const { turn } = water
    const middle = middleOf(water)
    if (!has(near(middle))) continue
    const at = (ahead: number, left: number) => from(middle, turn, ahead, left)
    for (let i = 0; i < DECK.planks; i++) {
      const plank = near(at(0, ((i + 0.5) / DECK.planks - 0.5) * DECK.wide))
      wood.box(
        [plank.x, 0, plank.z],
        [DECK.wide / DECK.planks - 0.03, DECK.high, DECK.deep],
        turn,
        shade(oak, 1.35 + ((i * 5) % 4) * 0.08),
        GRAIN,
      )
    }
    for (const side of [-1, 1])
      for (let i = 0; i < REEDS.count; i++) {
        const dice = (salt: number) => seededDice(i * 1.3 + turn, side, salt)
        const spot = at(
          0.9 + dice(1) * 1.6,
          side * (REEDS.from + dice(2) * REEDS.wide),
        )
        if (!isWet(spot)) continue
        const { x, z } = near(spot)
        const high = 0.8 + dice(3) * 0.9
        const [bx, bz] = [
          x + (dice(4) - 0.5) * 0.35,
          z + (dice(5) - 0.5) * 0.35,
        ]
        plain.pipe(
          [x, -0.1, z],
          [bx, high, bz],
          [0.022, 0.008],
          shade(reed, 0.8 + dice(6) * 0.45),
          { sides: 3 },
        )
        if (i % 4 === 0)
          plain.pipe(
            [bx, high - 0.04, bz],
            [bx, high + 0.17, bz],
            0.03,
            cattail,
            {
              sides: 5,
            },
          )
      }
  }
}

const BLOOMS = [
  heather,
  tint('#a85f9d'),
  tint('#c78abf'),
  tint('#e6d3e4'),
  gold,
]
export function fountains(parts: Parts) {
  const { stone, plain } = parts
  FOUNTAINS.map(near).forEach(({ x, z, r }, index) => {
    turned(
      stone,
      [x, 0, z],
      [x, 0.55, z],
      [
        [0, r * 0.94],
        [0.85, r * 0.94],
        [0.85, r],
        [1, r],
        [1, r - 0.35],
      ],
      sand,
      18,
    )
    stone.pipe([x, 0.55, z], [x, 0.2, z], r - 0.35, shade(sand, 0.8), {
      sides: 18,
    })
    ring(plain, [x, 0.42, z], true, 0, r - 0.34, tint('#4f8fa3'), 18)
    const tiers = index ? [1.25, 0.75] : [1]
    let y = 0.3
    for (const wide of tiers) {
      turned(
        stone,
        [x, y, z],
        [x, y + 1.05, z],
        [
          [0, 0.3],
          [0.55, 0.18],
          [0.72, 0.24],
          [0.9, wide],
          [1, wide],
          [1, wide - 0.1],
          [0.94, 0],
        ],
        shade(sand, 1.04),
        14,
      )
      y += 1
    }
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2
      const at = [
        x + Math.sin(angle) * (r + 0.35),
        z + Math.cos(angle) * (r + 0.35),
      ]
      ball(
        plain,
        [at[0], 0.06, at[1]],
        [0.24, 0.2, 0.24],
        shade(leaf, 0.9),
        5,
        3,
      )
      ball(
        plain,
        [at[0], 0.24, at[1]],
        [0.17, 0.1, 0.17],
        BLOOMS[i % BLOOMS.length],
        5,
        3,
      )
    }
  })
}

const BUNTING = [red, gold, teal, heather, cream]
export function bunting(parts: Parts, bulbs: Bulbs) {
  const { plain, wood } = parts
  const string = (from: Vec, to: Vec) => {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2])
    const count = Math.round(long / 0.62)
    const at = (share: number): Vec => [
      from[0] + (to[0] - from[0]) * share,
      from[1] +
        (to[1] - from[1]) * share -
        Math.sin(share * Math.PI) * long * 0.075,
      from[2] + (to[2] - from[2]) * share,
    ]
    const [dx, dz] = [(to[0] - from[0]) / long, (to[2] - from[2]) / long]
    for (let i = 0; i < count; i++) {
      const [a, b] = [at(i / count), at((i + 1) / count)]
      plain.bar(a, b, 0.025, iron)
      const middle = at((i + 0.5) / count)
      const flag: Array<Vec> = [
        [middle[0] - dx * 0.19, middle[1], middle[2] - dz * 0.19],
        [middle[0] + dx * 0.19, middle[1], middle[2] + dz * 0.19],
        [middle[0] + dz * 0.05, middle[1] - 0.42, middle[2] - dx * 0.05],
      ]
      const paint = BUNTING[i % BUNTING.length]
      plain.face(flag, paint)
      plain.face([...flag].reverse(), paint)
      if (i % 3 === 1) bulbs.push([a[0], a[1] - 0.1, a[2]])
    }
  }
  const pole = (px: number, pz: number, high = 5): Vec => {
    wood.pipe([px, 0, pz], [px, high, pz], [0.1, 0.07], oak)
    ball(parts.gloss, [px, high + 0.1, pz], 0.14, gold, 7)
    return [px, high - 0.1, pz]
  }
  const entry = BUNTING_POLES.entry.map(({ x, z }) => pole(x, z))
  string(entry[0], entry[1])
  string(entry[0], entry[2])
  string(entry[1], entry[3])
  string(entry[2], entry[4])
  string(entry[3], entry[5])
  string(entry[4], entry[5])
  const ringed = BUNTING_POLES.plaza.map(({ x, z }) => pole(x, z))
  const high = pole(BUNTING_POLES.high.x, BUNTING_POLES.high.z, 7.4)
  for (const one of ringed) string(high, one)
}

export function woodenHead(parts: Parts, bulbs: Bulbs) {
  const { x, z } = near(HEAD)
  const wood = parts.wood
  const y = HEAD_LIFT_M
  const bark = shade(oak, 1.25)
  const planks = 15
  const profile = (up: number) =>
    4.3 *
    (1 - Math.abs(up - 0.5) ** 2.6 * 2.4) *
    (up < 0.22 ? 0.82 + up * 0.8 : 1)
  const levels = 9
  for (let i = 0; i < planks; i++)
    for (let level = 0; level < levels; level++) {
      const [a, b] = [i, i + 1].map((n) => (n / planks) * Math.PI - Math.PI)
      const [y0, y1] = [level, level + 1].map((n) => n / levels)
      const at = (angle: number, up: number): Vec => {
        const r = profile(up)
        return [
          x + Math.sin(angle) * r * 0.92,
          y + 2 + up * 11,
          z + Math.cos(angle) * r,
        ]
      }
      const middle = (a + b) / 2
      const corners = [at(a, y0), at(b, y0), at(b, y1), at(a, y1)]
      const isMouth = level === 1 && Math.abs(middle + Math.PI / 2) < 0.62
      const isEye =
        level === 5 && Math.abs(Math.abs(middle + Math.PI / 2) - 0.5) < 0.24
      wood.facing(
        [Math.sin(middle), 0, Math.cos(middle)],
        corners,
        isMouth || isEye
          ? shade(oak, 0.16)
          : shade(bark, 0.78 + seededDice(i, level, 3) * 0.42),
        (_, n) => [n === 1 || n === 2 ? 0.8 : 0, n > 1 ? 1 : 0],
      )
      wood.bar(corners[0], corners[3], 0.13, shade(oak, 0.6))
    }
  for (const side of [-1, 1]) {
    wood.bar(
      [x - 4.05, y + 9.4, z + side * 0.5],
      [x - 3.1, y + 10.1, z + side * 3.3],
      0.75,
      shade(oak, 0.85),
    )
    wood.bar(
      [x - 4.4, y + 5.6, z + side * 0.25],
      [x - 3.5, y + 4.5, z + side * 3.1],
      0.6,
      shade(pale, 0.75),
    )
    wood.pipe(
      [x + 0.4, y + 10.6, z + side * 3.7],
      [x, y + 13.6, z + side * 6.2],
      [0.75, 0.45],
      shade(pale, 0.9),
      { sides: 8 },
    )
    wood.pipe(
      [x, y + 13.6, z + side * 6.2],
      [x - 0.6, y + 16.6, z + side * 5.6],
      [0.45, 0.05],
      shade(pale, 1),
      { sides: 8 },
    )
  }
  wood.pipe(
    [x - 3.7, y + 9, z],
    [x - 5.1, y + 6, z],
    [0.5, 0.95],
    shade(bark, 0.92),
    {
      sides: 7,
    },
  )
  for (let i = 0; i < 13; i++) {
    const aside = (i / 12) * 2 - 1
    const reach = 2 - Math.abs(aside) * 1.2
    wood.bar(
      [x - 3.9 + aside ** 2 * 1.5, y + 4, z + aside * 3.3],
      [x - 4.4 + aside ** 2 * 1.6, y + 4 - reach * 1.9, z + aside * 2.7],
      0.42,
      shade(pale, 0.62 + (i % 3) * 0.12),
    )
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    wood.pipe(
      [x + Math.sin(angle) * 3.5, y + 11.6, z + Math.cos(angle) * 3.8],
      [
        x + Math.sin(angle) * 3.3,
        y + 14 + (i % 3) * 0.7,
        z + Math.cos(angle) * 3.6,
      ],
      [0.42, 0.34],
      shade(oak, 0.9 + (i % 2) * 0.25),
    )
  }
  ring(wood, [x, y + 12.4, z], true, 0, 3.6, shade(oak, 0.5), 12)
  for (const side of [-1, 1])
    for (const far of [-2.4, 2.2])
      wood.box(
        [x + far, 0, z + side * 2.3],
        [0.7, y + 2.6, 0.7],
        0,
        shade(oak, 0.8),
        GRAIN,
      )
  for (let i = 0; i < 6; i++) bulbs.push([x - 4.2, 1.2, z - 5 + i * 2])
}

const LABELS = [
  'Kalmar',
  'Nachtflug',
  'Freifall',
  'Riesenrad',
  'Kettenflieger',
  'Windjammer',
  'Karussell',
  'Heidebahn',
  'Wildwasser',
] as const
const LABEL_PAINTS = [
  '#8f3029',
  '#23656a',
  '#7a3f73',
  '#9b6a1d',
  '#a8496a',
  '#3f6640',
]
const ROW = 96
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
export function labelPicture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = ROW * LABELS.length
  const pen = canvas.getContext('2d')!
  LABELS.forEach((text, i) => {
    const y = i * ROW
    pen.fillStyle = LABEL_PAINTS[i % LABEL_PAINTS.length]
    pen.fillRect(0, y, 512, ROW)
    pen.strokeStyle = '#e9c66b'
    pen.lineWidth = 4
    pen.strokeRect(6, y + 6, 500, ROW - 12)
    pen.fillStyle = '#fbf1d6'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `800 ${ROW * 0.58}px ${FONT}`
    pen.fillText(text, 256, y + ROW * 0.53, 460)
  })
  return canvas
}

export function labelBoards(parts: Parts) {
  const { wood } = parts
  const boards: Array<{ corners: ReadonlyArray<Vec>; row: number; out: Vec }> =
    []
  const board = (
    text: (typeof LABELS)[number],
    [x, y, z]: Vec,
    turn: number,
    wide: number,
    posts: ReadonlyArray<{ x: number; z: number }> = [],
  ) => {
    const high = (wide * ROW) / 512
    const at = (aside: number, up: number, ahead: number): Vec => [
      x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
      y + up,
      z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
    ]
    wood.box(
      at(0, -high / 2 - 0.06, 0),
      [wide + 0.12, high + 0.12, 0.08],
      turn,
      oak,
    )
    for (const post of posts)
      wood.box(
        [post.x, 0, post.z],
        [0.16, y + high / 2 + 0.3, 0.16],
        turn,
        oak,
        GRAIN,
      )
    for (const way of [1, -1])
      boards.push({
        row: LABELS.indexOf(text),
        out: [Math.sin(turn) * way, 0, Math.cos(turn) * way],
        corners: [
          at((-wide / 2) * way, -high / 2, 0.05 * way),
          at((wide / 2) * way, -high / 2, 0.05 * way),
          at((wide / 2) * way, high / 2, 0.05 * way),
          at((-wide / 2) * way, high / 2, 0.05 * way),
        ],
      })
  }
  for (const one of RIDE_SIGNS) {
    const posts = one.posts ? signPosts(one) : []
    board(
      one.ride as (typeof LABELS)[number],
      [one.x, one.y, one.z],
      one.turn,
      one.wide,
      posts,
    )
  }
  return { boards, rows: LABELS.length }
}

export function balloons(parts: Parts) {
  const { gloss } = parts
  const paints = [red, gold, teal, heather, tint('#d4708f')]
  for (const { x, z } of BALLOONS) {
    gloss.pipe([x, 0, z], [x, 1.1, z], 0.05, iron)
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4
      const far = 0.16 + (i % 3) * 0.2
      const at: Vec = [
        x + Math.sin(angle) * far,
        2.1 + (i % 4) * 0.24,
        z + Math.cos(angle) * far,
      ]
      gloss.bar([x, 1, z], [at[0], at[1] - 0.2, at[2]], 0.012, white)
      ball(gloss, at, [0.19, 0.23, 0.19], paints[i % paints.length], 8)
    }
  }
  striped(
    gloss,
    [BALLOONS[0].x, 0.9, BALLOONS[0].z],
    [
      [0.3, 0],
      [0.02, 0.2],
    ],
    [red, cream],
    { sides: 8 },
  )
}
