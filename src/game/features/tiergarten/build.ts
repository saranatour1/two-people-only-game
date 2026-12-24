import { BufferAttribute, CanvasTexture, IcosahedronGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { BENCHES } from '../../../../convex/lib/tiergarten'
import { Builder, shade, tint } from '../../outdoors/builder'
import type { Tint, Vec } from '../../outdoors/builder'
import { chance } from '../../outdoors/town'
import {
  AREA,
  BOULDERS,
  GATE,
  HILL,
  ISLAND,
  LAMPS,
  PATH_HALF,
  PENS,
  PERCH,
  POND,
  RING,
  SHELTERS,
  SHORE,
  GATE_RAILS,
  hillAt,
  islandAt,
  oval,
  penOf,
} from './places'
import type { Pen } from './places'

/** Everything in the Tiergarten that does not move, in as few meshes as it takes. */

/** Metres that one repeat of the scanned oak covers. */
const WOOD_REPEATS_EVERY_M = 1.2
const WOOD = tint('#e2cfae')
const DARK = tint('#8d7458')
const IRON = tint('#2c3130')
const WHITE = tint('#ffffff')

type Parts = { wood: Builder; metal: Builder; glass: Builder; stone: Builder }

/** A place on a bench, a sign or a roof, turned the way it faces. */
const turned =
  (x: number, z: number, turn: number) =>
  (aside: number, y: number, ahead: number): Vec => [
    x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
    y,
    z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
  ]

/** Boards on iron legs, with a back to lean on. */
function bench({ wood, metal }: Parts, x: number, z: number, turn: number) {
  const at = turned(x, z, turn)
  const paint = (index: number) =>
    shade(WOOD, 0.82 + chance(x + index, z, 3) * 0.18)
  const long = 1.72
  for (let i = 0; i < 4; i++)
    wood.box(
      at(0, 0.375, -0.16 + i * 0.125),
      [long, 0.038, 0.108],
      turn,
      paint(i),
      WOOD_REPEATS_EVERY_M,
    )
  // The boards of the back lean away from you.
  for (let i = 0; i < 3; i++) {
    const [y, back] = [0.5 + i * 0.13, -0.245 - i * 0.03]
    const [w, h, d] = [long / 2, 0.108, 0.03]
    const corner = (s: number, up: number, out: number) =>
      at(s * w, y + up * h, back - up * 0.025 + out * d)
    const sides: Array<[ReadonlyArray<Vec>, number]> = [
      [
        [corner(-1, 0, 1), corner(1, 0, 1), corner(1, 1, 1), corner(-1, 1, 1)],
        h,
      ],
      [
        [corner(1, 0, 0), corner(-1, 0, 0), corner(-1, 1, 0), corner(1, 1, 0)],
        h,
      ],
      [
        [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, 0), corner(-1, 1, 0)],
        d,
      ],
      [
        [corner(-1, 0, 0), corner(1, 0, 0), corner(1, 0, 1), corner(-1, 0, 1)],
        d,
      ],
      [[corner(1, 0, 1), corner(1, 0, 0), corner(1, 1, 0), corner(1, 1, 1)], h],
      [
        [
          corner(-1, 0, 0),
          corner(-1, 0, 1),
          corner(-1, 1, 1),
          corner(-1, 1, 0),
        ],
        h,
      ],
    ]
    for (const [face, high] of sides)
      wood.face(face, paint(4 + i), (_, index) => [
        index === 1 || index === 2 ? long / WOOD_REPEATS_EVERY_M : 0,
        (i * 0.31 + (index > 1 ? high : 0)) / WOOD_REPEATS_EVERY_M,
      ])
  }
  for (const side of [-0.68, 0.68]) {
    metal.bar(at(side, 0, 0.2), at(side, 0.37, 0.17), 0.045, IRON)
    metal.bar(at(side, 0, -0.27), at(side, 0.4, -0.2), 0.045, IRON)
    metal.bar(at(side, 0.38, -0.2), at(side, 0.88, -0.32), 0.04, IRON)
    metal.bar(at(side, 0.36, 0.24), at(side, 0.36, -0.22), 0.04, IRON)
    // Something to put an arm on.
    metal.bar(at(side, 0.37, 0.17), at(side, 0.6, 0.19), 0.03, IRON)
    metal.bar(at(side, 0.6, 0.21), at(side, 0.62, -0.26), 0.035, IRON)
  }
}

type Line = { from: readonly [number, number]; to: readonly [number, number] }
const sidesOf = ({
  minX,
  maxX,
  minZ,
  maxZ,
}: Omit<Pen, 'id' | 'sign'>): Array<Line> => [
  { from: [minX, minZ], to: [maxX, minZ] },
  { from: [maxX, minZ], to: [maxX, maxZ] },
  { from: [maxX, maxZ], to: [minX, maxZ] },
  { from: [minX, maxZ], to: [minX, minZ] },
]

/** Calls back for posts at even distances, and for the gaps between them. */
function along(
  { from, to }: Line,
  apart: number,
  post: (x: number, z: number) => void,
  gap: (a: readonly [number, number], b: readonly [number, number]) => void,
) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.max(1, Math.round(length / apart))
  const at = (index: number) =>
    [
      from[0] + ((to[0] - from[0]) * index) / count,
      from[1] + ((to[1] - from[1]) * index) / count,
    ] as const
  for (let i = 0; i < count; i++) {
    post(...at(i))
    gap(at(i), at(i + 1))
  }
}

/** Round logs, split once, between posts that stand not quite straight. */
function fence(
  { wood }: Parts,
  line: Line,
  { high, rails }: { high: number; rails: ReadonlyArray<number> },
) {
  const post = (x: number, z: number) =>
    wood.box(
      [x, 0, z],
      [0.13, high + chance(x, z) * 0.06, 0.13],
      (chance(x, z, 1) - 0.5) * 0.3,
      shade(DARK, 0.9 + chance(x, z, 2) * 0.3),
      WOOD_REPEATS_EVERY_M,
    )
  along(line, 2.2, post, ([ax, az], [bx, bz]) => {
    const turn = -Math.atan2(bz - az, bx - ax)
    for (const y of rails)
      wood.box(
        [(ax + bx) / 2, y - 0.045, (az + bz) / 2],
        [Math.hypot(bx - ax, bz - az) + 0.04, 0.09, 0.055],
        turn,
        shade(DARK, 1.05 + chance(ax + y, bz) * 0.35),
        WOOD_REPEATS_EVERY_M,
      )
  })
  post(...line.to)
}

/** A low wall with glass on it, for whoever could climb over anything else. */
function pane({ stone, metal, glass }: Parts, line: Line, top: number) {
  const [low, thick] = [0.42, 0.24]
  const post = (x: number, z: number) =>
    metal.box([x, low, z], [0.07, top - low, 0.07], 0, IRON)
  along(line, 2.4, post, ([ax, az], [bx, bz]) => {
    const turn = -Math.atan2(bz - az, bx - ax)
    const length = Math.hypot(bx - ax, bz - az)
    const mid = [(ax + bx) / 2, (az + bz) / 2] as const
    stone.box(
      [mid[0], 0, mid[1]],
      [length + thick, low, thick],
      turn,
      shade(WHITE, 0.62 + chance(ax, bz) * 0.12),
      1.5,
    )
    metal.box([mid[0], top - 0.05, mid[1]], [length, 0.05, 0.05], turn, IRON)
    const corners: Array<Vec> = [
      [ax, low, az],
      [bx, low, bz],
      [bx, top, bz],
      [ax, top, az],
    ]
    glass.face(corners, WHITE)
  })
}

/** Low boards all around, for a meerkat to look over. */
function box({ wood }: Parts, line: Line) {
  const nothing = () => undefined
  along(line, 2, nothing, ([ax, az], [bx, bz]) => {
    const turn = -Math.atan2(bz - az, bx - ax)
    const length = Math.hypot(bx - ax, bz - az)
    const mid = [(ax + bx) / 2, (az + bz) / 2] as const
    for (let i = 0; i < 3; i++)
      wood.box(
        [mid[0], i * 0.165, mid[1]],
        [length, 0.155, 0.07],
        turn,
        shade(DARK, 1.1 + chance(ax + i, bz) * 0.35),
        WOOD_REPEATS_EVERY_M,
      )
    wood.box(
      [mid[0], 0.495, mid[1]],
      [length + 0.12, 0.045, 0.17],
      turn,
      shade(WOOD, 0.92),
      WOOD_REPEATS_EVERY_M,
    )
  })
}

/** A trunk on the ground, round enough, with its rings at both ends. */
function log(into: Builder, from: Vec, to: Vec, radius: number, paint: Tint) {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const long = Math.hypot(dx, dz)
  const sides = 12
  const rim = (end: Vec, index: number): Vec => {
    const angle = (index / sides) * Math.PI * 2
    const out = radius * (0.94 + chance(index % sides, long) * 0.12)
    const flat = Math.cos(angle) * out
    return [
      end[0] - (dz / long) * flat,
      end[1] + Math.sin(angle) * out,
      end[2] + (dx / long) * flat,
    ]
  }
  const length = Math.hypot(long, dy)
  for (let i = 0; i < sides; i++)
    into.face(
      [rim(from, i), rim(from, i + 1), rim(to, i + 1), rim(to, i)],
      shade(paint, 0.85 + chance(i, long, 2) * 0.3),
      (_, index) => [
        index > 1 ? length / WOOD_REPEATS_EVERY_M : 0,
        (i + (index === 1 || index === 2 ? 1 : 0)) * 0.1,
      ],
    )
  const rings = Array.from({ length: sides }, (_, index) => index)
  into.face(
    [...rings].reverse().map((i) => rim(from, i)),
    WOOD,
  )
  into.face(
    rings.map((i) => rim(to, i)),
    WOOD,
  )
}

const CAGE = 2.9
function aviary({ wood, metal }: Parts) {
  const pen = penOf('owl')
  const { minX, maxX, minZ, maxZ } = pen
  for (const line of sidesOf(pen)) {
    along(
      line,
      1.75,
      (x, z) =>
        wood.box([x, 0, z], [0.13, CAGE, 0.13], 0, DARK, WOOD_REPEATS_EVERY_M),
      () => undefined,
    )
    const back = line.from[1] === maxZ && line.to[1] === maxZ
    if (back) {
      // Boards behind it keep the wind out.
      wood.box(
        [(minX + maxX) / 2, 0, maxZ],
        [maxX - minX, CAGE, 0.05],
        0,
        shade(DARK, 1.3),
        WOOD_REPEATS_EVERY_M,
      )
      continue
    }
    along(
      line,
      0.11,
      (x, z) => metal.bar([x, 0.3, z], [x, CAGE, z], 0.014, IRON),
      () => undefined,
    )
    const { from, to } = line
    for (const y of [0.3, 1.6])
      metal.bar([from[0], y, from[1]], [to[0], y, to[1]], 0.03, IRON)
    const turn = from[1] === to[1] ? 0 : Math.PI / 2
    wood.box(
      [(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2],
      [Math.hypot(to[0] - from[0], to[1] - from[1]), 0.3, 0.06],
      turn,
      shade(DARK, 1.2),
      WOOD_REPEATS_EVERY_M,
    )
  }
  roof(wood, {
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    w: maxX - minX + 0.7,
    d: maxZ - minZ + 0.7,
    low: CAGE,
    rise: 0.75,
  })
  // A trunk with a branch to sit on.
  const bark = shade(DARK, 0.8)
  const { x, y, z } = PERCH
  wood.bar([x - 1.5, 0, z + 0.7], [x - 1.2, 2.5, z + 0.5], 0.24, bark)
  wood.bar([x - 1.4, y - 0.12, z + 0.6], [x + 1.6, y, z - 0.9], 0.12, bark)
  wood.bar(
    [x + 0.4, y - 0.05, z - 0.35],
    [x + 0.9, y + 0.7, z + 0.2],
    0.07,
    bark,
  )
}

/** Two slopes of boards. The ridge runs from side to side. */
function roof(
  into: Builder,
  at: { x: number; z: number; w: number; d: number; low: number; rise: number },
) {
  const { x, z, w, d, low, rise } = at
  const count = Math.ceil(d / 2 / 0.24)
  const y = (share: number) => low + rise * (1 - share)
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const [a, b] = [i / count, (i + 1) / count + 0.03]
      const lift = 0.02 + (i % 2) * 0.012
      const row = (share: number, up: number): [Vec, Vec] => [
        [x - (side * w) / 2, y(share) + up, z + (side * share * d) / 2],
        [x + (side * w) / 2, y(share) + up, z + (side * share * d) / 2],
      ]
      const [[p, q], [s, r]] = [row(b, lift), row(a, lift)]
      const paint = shade(DARK, 0.7 + chance(i, side, z) * 0.3)
      const grain = (_: Vec, index: number) =>
        [
          index === 1 || index === 2 ? w / WOOD_REPEATS_EVERY_M : 0,
          (i * 0.4 + (index > 1 ? 0.24 : 0)) / WOOD_REPEATS_EVERY_M,
        ] as const
      into.face([p, q, r, s], paint, grain)
      into.face([s, r, q, p], shade(paint, 0.6), grain)
    }
  for (const side of [-1, 1]) {
    const edge = x + (side * w) / 2 - side * 0.35
    const gable: Array<Vec> = [
      [edge, low, z - (d / 2) * 0.95],
      [edge, low, z + (d / 2) * 0.95],
      [edge, low + rise * 0.95, z],
    ]
    const paint = shade(DARK, 0.9)
    const grain = ([, gy, gz]: Vec) =>
      [gz / WOOD_REPEATS_EVERY_M, gy / WOOD_REPEATS_EVERY_M] as const
    into.face(gable, paint, grain)
    into.face([...gable].reverse(), paint, grain)
  }
}

function shelter({ wood }: Parts, { x, z, w, d }: (typeof SHELTERS)[number]) {
  const back = z < POND.z ? -1 : 1
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      wood.box(
        [x + side * (w / 2 - 0.1), 0, z + end * (d / 2 - 0.1)],
        [0.17, 2.3, 0.17],
        0,
        DARK,
        WOOD_REPEATS_EVERY_M,
      )
  wood.box(
    [x, 0.05, z + back * (d / 2 - 0.05)],
    [w - 0.2, 2.2, 0.05],
    0,
    shade(DARK, 0.9),
    WOOD_REPEATS_EVERY_M,
  )
  roof(wood, { x, z, w: w + 0.6, d: d + 0.7, low: 2.3, rise: 0.8 })
  // Hay for later.
  const hay = tint('#d8bd74')
  for (const [aside, y, turn] of [
    [-0.75, 0, 0.1],
    [0.2, 0, -0.12],
    [-0.3, 0.42, 0.3],
  ] as const)
    wood.box(
      [x + aside, y, z + back * (d / 2 - 0.6)],
      [0.85, 0.42, 0.5],
      turn,
      shade(hay, 1 + chance(aside, z) * 0.2),
      WOOD_REPEATS_EVERY_M,
    )
}

/** Tall enough to read over somebody's head. */
export const ARCH = { low: 2.45, wide: 3.5, high: 0.7 }
function gate(parts: Parts) {
  const { wood } = parts
  const { x, z, half } = GATE
  for (const side of [-1, 1]) {
    wood.box(
      [x, 0, z + side * half],
      [0.26, 3.35, 0.26],
      0,
      DARK,
      WOOD_REPEATS_EVERY_M,
    )
    wood.box(
      [x, 3.35, z + side * half],
      [0.36, 0.07, 0.36],
      0,
      shade(DARK, 0.8),
      WOOD_REPEATS_EVERY_M,
    )
  }
  for (const y of [ARCH.low - 0.14, ARCH.low + ARCH.high + 0.02])
    wood.box(
      [x, y, z],
      [half * 2, 0.12, 0.14],
      Math.PI / 2,
      DARK,
      WOOD_REPEATS_EVERY_M,
    )
  for (const { z: middle, d } of GATE_RAILS)
    fence(
      parts,
      { from: [x, middle - d / 2], to: [x, middle + d / 2] },
      { high: 1, rails: [0.38, 0.8] },
    )
}

/** The post under each name board. */
function post({ wood }: Parts, { sign: { x, z, turn } }: Pen) {
  const at = turned(x, z, turn)
  for (const side of [-0.42, 0.42])
    wood.box(
      at(side, 0, 0.02),
      [0.07, 1.62, 0.07],
      turn,
      DARK,
      WOOD_REPEATS_EVERY_M,
    )
  wood.box(
    at(0, 0.98, 0.04),
    [1.06, 0.56, 0.035],
    turn,
    WOOD,
    WOOD_REPEATS_EVERY_M,
  )
}

/** Every blade is a bent, pointed strip. */
function blade(
  into: Builder,
  [x, y, z]: Vec,
  {
    high,
    wide,
    turn,
    lean,
    paint,
  }: {
    high: number
    wide: number
    turn: number
    lean: number
    paint: Tint
  },
) {
  const [sx, sz] = [Math.cos(turn) * wide, -Math.sin(turn) * wide]
  const [lx, lz] = [Math.sin(turn) * lean, Math.cos(turn) * lean]
  const at = (up: number, side: number): Vec => [
    x + lx * up * up + sx * side * (1 - up * 0.45),
    y + high * up,
    z + lz * up * up + sz * side * (1 - up * 0.45),
  ]
  into.face(
    [at(0, -1), at(0, 1), at(0.55, 1), at(0.55, -1)],
    shade(paint, 0.72),
  )
  into.face([at(0.55, -1), at(0.55, 1), at(1, 0)], paint)
}

/** Reeds and lilies in the pond, and long grass where nobody mows. */
function green() {
  const plants = new Builder()
  const reed = tint('#8fa65a')
  const grass = tint('#86a24e')
  // Not in front of the two benches at the water.
  for (const middle of [0.62, 1.05, 2.3, 2.75, 3.6, 4.05, 5.3])
    for (let i = 0; i < 46; i++) {
      const angle = middle + (chance(middle, i, 1) - 0.5) * 0.34
      const out = 0.86 + chance(middle, i, 2) * 0.1
      const at: Vec = [
        POND.x + Math.cos(angle) * POND.rx * out,
        0,
        POND.z + Math.sin(angle) * POND.rz * out,
      ]
      const turn = chance(middle, i, 3) * 6.28
      const high = 0.7 + chance(middle, i, 4) * 0.75
      const paint = shade(reed, 0.75 + chance(middle, i, 5) * 0.4)
      blade(plants, at, { high, wide: 0.014, turn, lean: 0.16, paint })
      if (chance(middle, i, 6) < 0.16) {
        const top = high + 0.15
        plants.bar(at, [at[0], top, at[2]], 0.012, paint)
        plants.bar(
          [at[0], top - 0.2, at[2]],
          [at[0], top, at[2]],
          0.036,
          tint('#5b3a22'),
        )
      }
    }
  for (const [x, z] of [
    [-168.2, -72.4],
    [-167.7, -73.1],
    [-168.9, -73.2],
    [-158.1, -78.6],
    [-157.5, -77.9],
    [-158.9, -79],
    [-166.8, -78.9],
    [-159.2, -71],
  ]) {
    for (let i = 0; i < 3; i++) {
      const size = 0.17 + chance(x, i, 1) * 0.13
      const [px, pz] = [
        x + (chance(x, i, 2) - 0.5) * 0.8,
        z + (chance(z, i, 3) - 0.5) * 0.8,
      ]
      const from = chance(x, i, 4) * 6.28
      // A round leaf with a slice cut out of it.
      const leaf: Array<Vec> = [[px, 0.022, pz]]
      for (let step = 0; step <= 14; step++) {
        const angle = from + 0.25 + (step / 14) * 5.8
        leaf.push([
          px + Math.cos(angle) * size,
          0.024,
          pz - Math.sin(angle) * size,
        ])
      }
      plants.face(leaf, shade(tint('#5f8a45'), 0.8 + chance(z, i, 5) * 0.4))
      if (i || chance(x, z, 6) < 0.35) continue
      for (let petal = 0; petal < 9; petal++)
        blade(plants, [px, 0.03, pz], {
          high: 0.1,
          wide: 0.022,
          turn: (petal / 9) * 6.28,
          lean: 0.08,
          paint: tint(chance(x, z, 7) > 0.5 ? '#f6dfe6' : '#fbf6ea'),
        })
    }
  }
  const tuft = (x: number, y: number, z: number, big: number) => {
    for (let i = 0; i < 9; i++)
      blade(
        plants,
        [
          x + (chance(x, i, 1) - 0.5) * 0.22,
          y,
          z + (chance(z, i, 2) - 0.5) * 0.22,
        ],
        {
          high: (0.16 + chance(x, i, 3) * 0.24) * big,
          wide: 0.011,
          turn: chance(z, i, 4) * 6.28,
          lean: 0.1 * big,
          paint: shade(grass, 0.7 + chance(x, i, 5) * 0.5),
        },
      )
  }
  for (const pen of PENS) {
    if (pen.id === 'owl' || pen.id === 'meerkat') continue
    for (const { from, to } of sidesOf(pen)) {
      const count = Math.round(
        Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.1,
      )
      for (let i = 0; i < count; i++) {
        const share = (i + chance(from[0], i, 8)) / count
        const off = (chance(to[1], i, 9) - 0.5) * 0.5
        tuft(
          from[0] + (to[0] - from[0]) * share + off,
          0,
          from[1] + (to[1] - from[1]) * share + off,
          1.1,
        )
      }
    }
  }
  for (const { x, z, size } of BOULDERS)
    for (let i = 0; i < 9; i++) {
      const angle = chance(x, i, 10) * 6.28
      tuft(x + Math.cos(angle) * size, 0, z + Math.sin(angle) * size, 1.3)
    }
  for (let i = 0; i < 26; i++) {
    const angle = chance(i, 3, 11) * 6.28
    const at = {
      x: ISLAND.x + Math.cos(angle) * ISLAND.rx * 0.86,
      z: ISLAND.z + Math.sin(angle) * ISLAND.rz * 0.86,
    }
    tuft(at.x, islandAt(at) - 0.02, at.z, 1.2)
  }
  return plants.geometry()
}

/** Ground that rises: a grid pulled up in the middle, down to just below the rest. */
function mound(
  { x, z, rx, rz }: { x: number; z: number; rx: number; rz: number },
  high: (at: { x: number; z: number }) => number,
  metres: number,
) {
  const built = new Builder()
  const [rings, sides] = [9, 40]
  const at = (ring: number, side: number): Vec => {
    const angle = (side / sides) * Math.PI * 2
    const share = ring / rings
    const spot = {
      x: x + Math.cos(angle) * rx * share,
      z: z + Math.sin(angle) * rz * share,
    }
    const rough = (chance(ring, side % sides, x) - 0.5) * 0.05 * share
    return [spot.x, high(spot) + rough - (ring === rings ? 0.08 : 0), spot.z]
  }
  for (let ring = 0; ring < rings; ring++)
    for (let side = 0; side < sides; side++) {
      const corners = [
        at(ring, side),
        at(ring, side + 1),
        at(ring + 1, side + 1),
        at(ring + 1, side),
      ]
      built.face(ring ? corners : corners.slice(1), WHITE, ([px, , pz]) => [
        px / metres,
        pz / metres,
      ])
    }
  return softened(built.geometry())
}

/** Rounds off the light on a surface made of separate faces. */
function softened(geometry: BufferGeometry) {
  const at = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const sums = new Map<string, [number, number, number]>()
  const key = (index: number) =>
    [at.getX(index), at.getY(index), at.getZ(index)]
      .map((value) => Math.round(value * 500))
      .join(' ')
  for (let i = 0; i < at.count; i++) {
    const sum = sums.get(key(i)) ?? [0, 0, 0]
    sum[0] += normal.getX(i)
    sum[1] += normal.getY(i)
    sum[2] += normal.getZ(i)
    sums.set(key(i), sum)
  }
  const smooth = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = sums.get(key(i))!
    const length = Math.hypot(x, y, z) || 1
    smooth.set([x / length, y / length, z / length], i * 3)
  }
  geometry.setAttribute('normal', new BufferAttribute(smooth, 3))
  return geometry
}

/** One big stone, lumpy and half in the ground. */
function boulder({ x, z, size }: (typeof BOULDERS)[number]) {
  const stone = new IcosahedronGeometry(size, 5)
  const at = stone.getAttribute('position')
  const uv = stone.getAttribute('uv')
  for (let i = 0; i < at.count; i++) {
    const [px, py, pz] = [at.getX(i), at.getY(i), at.getZ(i)].map(
      (value) => value / size,
    )
    const lump =
      1 +
      0.13 * Math.sin(px * 3.1 + x) * Math.cos(pz * 2.7 + z) +
      0.08 * Math.sin(py * 5.3 + z + px * 2) +
      0.03 * Math.sin(px * 11 + py * 9) * Math.cos(pz * 12)
    // Flatter on top and at the sides, as if something had split it.
    const cut = (value: number, most: number) =>
      value > most ? most + (value - most) * 0.25 : value
    const spot = {
      x: x + cut(px * lump, 0.72) * size * 1.08,
      y: cut(py * lump, 0.6) * size * 0.78,
      z: z + cut(pz * lump, 0.8) * size * 0.9,
    }
    at.setXYZ(i, spot.x, spot.y, spot.z)
    uv.setXY(i, (spot.x + spot.y * 0.6) / 1.4, (spot.z + spot.y * 0.6) / 1.4)
  }
  stone.computeVertexNormals()
  return softened(stone)
}

export function build() {
  const parts: Parts = {
    wood: new Builder(),
    metal: new Builder(),
    glass: new Builder(),
    stone: new Builder(),
  }
  for (const { x, z, turn } of BENCHES) bench(parts, x, z, turn)
  for (const pen of PENS) {
    post(parts, pen)
    if (pen.id === 'owl') aviary(parts)
    else
      for (const line of sidesOf(pen)) {
        if (pen.id === 'bear') pane(parts, line, 2.1)
        else if (pen.id === 'meerkat') box(parts, line)
        else if (pen.id === 'boar')
          fence(parts, line, { high: 1.05, rails: [0.24, 0.5, 0.92] })
        else fence(parts, line, { high: 1.3, rails: [0.4, 0.8, 1.18] })
      }
  }
  for (const one of SHELTERS) shelter(parts, one)
  gate(parts)
  // Something to drink from.
  for (const [x, z, turn] of [
    [-166.6, -90.95, 0],
    [-150.6, -46.2, 0.05],
  ] as const) {
    const at = turned(x, z, turn)
    for (const side of [-0.2, 0.2])
      parts.wood.box(
        at(0, 0.12, side),
        [1.7, 0.32, 0.05],
        turn,
        DARK,
        WOOD_REPEATS_EVERY_M,
      )
    for (const side of [-0.85, 0.85])
      parts.wood.box(
        at(side, 0, 0),
        [0.07, 0.46, 0.45],
        turn,
        DARK,
        WOOD_REPEATS_EVERY_M,
      )
    parts.metal.box(at(0, 0.3, 0), [1.64, 0.02, 0.36], turn, tint('#3d4f52'))
  }
  // Two logs for the bear, and one where the meerkats live.
  const bark = shade(DARK, 0.75)
  log(parts.wood, [-186.8, 0.2, -73.6], [-187.6, 0.24, -66.4], 0.23, bark)
  log(parts.wood, [-141.6, 0.1, -84.6], [-145.8, 0.13, -84.4], 0.12, bark)
  return {
    wood: parts.wood.geometry(),
    metal: parts.metal.geometry(),
    glass: parts.glass.geometry(),
    stone: parts.stone.geometry(),
    green: green(),
    island: mound(ISLAND, islandAt, 2.4),
    hill: mound({ ...HILL, rx: HILL.r, rz: HILL.r }, hillAt, 1.3),
    boulders: BOULDERS.map(boulder),
    lamps: LAMPS.map(
      ({ x, z }) => [x, z, Math.atan2(POND.x - x, POND.z - z)] as const,
    ),
  }
}

const SHARP = 16
/**
 * What the ground is made of, seen from above: red where there is gravel,
 * green where hooves have left mud, blue where there is sand.
 */
export function groundMask() {
  const canvas = document.createElement('canvas')
  canvas.width = (AREA.maxX - AREA.minX) * SHARP
  canvas.height = (AREA.maxZ - AREA.minZ) * SHARP
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#000000'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.globalCompositeOperation = 'lighter'
  pen.setTransform(SHARP, 0, 0, SHARP, -AREA.minX * SHARP, -AREA.minZ * SHARP)
  pen.lineCap = pen.lineJoin = 'round'
  // Soft edges, for grass that grows into it.
  const soft = (paint: string, wide: number, draw: () => void) => {
    pen.filter = `blur(${wide * SHARP}px)`
    pen.fillStyle = pen.strokeStyle = paint
    draw()
    pen.filter = 'none'
  }
  const trace = (points: ReadonlyArray<readonly [number, number]>) => {
    pen.beginPath()
    points.forEach(([x, z]) => pen.lineTo(x, z))
  }

  soft('#ff0000', 0.16, () => {
    trace(oval(RING, 60, 0.012))
    pen.closePath()
    pen.lineWidth = PATH_HALF * 2
    pen.stroke()
    trace([
      [RING.x + RING.rx, GATE.z],
      [AREA.maxX - 1.4, GATE.z],
    ])
    pen.stroke()
    // A place to put your feet at every bench, and a way to the owl.
    for (const { x, z, turn } of BENCHES) {
      pen.save()
      pen.translate(x + Math.sin(turn) * 0.35, z + Math.cos(turn) * 0.35)
      pen.rotate(-turn)
      pen.fillRect(-1.35, -0.95, 2.7, 1.9)
      pen.restore()
    }
    for (const [from, to] of [
      [
        [-174.6, -75],
        [-177.2, -75],
      ],
      [
        [-143.4, -75],
        [-143.4, -72],
      ],
      [
        [-143.2, -76],
        [-143.2, -78],
      ],
    ] as const) {
      trace([from, to])
      pen.lineWidth = 2
      pen.stroke()
    }
  })
  const patches = (
    paint: string,
    wide: number,
    all: ReadonlyArray<readonly [x: number, z: number, rx: number, rz: number]>,
  ) =>
    soft(paint, wide, () => {
      for (const [x, z, rx, rz] of all) {
        trace(oval({ x, z, rx, rz }, 24, 0.1))
        pen.fill()
      }
    })
  const mud = '#00ff00'
  const boar = penOf('boar')
  patches(mud, 0.5, [
    [-171.6, -57.6, 4.6, 1.5],
    [-182, -52.4, 1.1, 5.6],
    [-167.3, -50.4, 1.2, 4.2],
    [-175, -48, 3, 1.6],
  ])
  patches('#009000', 0.7, [
    [(boar.minX + boar.maxX) / 2, (boar.minZ + boar.maxZ) / 2, 8.4, 6.4],
    // Where the others stand all day.
    [-166.6, -91.8, 1.8, 0.9],
    [-180, -100, 2.6, 1.2],
    [-145.2, -49.8, 2.2, 1.3],
    [-150.6, -47, 1.6, 0.9],
    [-182.4, -74, 1, 6],
  ])
  const sandy = penOf('meerkat')
  soft('#0000ff', 0.12, () =>
    pen.fillRect(
      sandy.minX,
      sandy.minZ,
      sandy.maxX - sandy.minX,
      sandy.maxZ - sandy.minZ,
    ),
  )
  patches('#0000ff', 0.35, [
    [-143.6, -68.3, 2.3, 1.6],
    [-186.4, -68, 1.6, 2.4],
  ])
  // A narrow edge of trodden ground around the water.
  soft('#005000', 0.2, () => {
    trace(SHORE)
    pen.closePath()
    pen.lineWidth = 0.7
    pen.stroke()
  })
  return new CanvasTexture(canvas)
}
