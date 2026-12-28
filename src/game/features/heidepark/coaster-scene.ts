import { Builder, shade, tint } from '../../outdoors/builder'
import type { Tint, Vec } from '../../outdoors/builder'
import { kalmarTrack, nachtflugTrack } from './coasters'
import { MIDDLE, PLATFORMS, offPath } from './layout'
import { PAINT, ball, railing, striped, turned } from './parts'
import type { Parts } from './parts'
import { KALMAR, NACHTFLUG } from './rides'
import { GRAIN, steelTrack } from './steel'

const { oak, pale, white, cream, iron, red, gold, slate, orange } = PAINT
const KALMAR_PAINT = {
  rails: tint('#2f8790'),
  frame: tint('#22505c'),
  posts: tint('#6a567f'),
}
const NACHT_PAINT = {
  rails: tint('#efe9da'),
  frame: tint('#8c2f38'),
  posts: tint('#33513f'),
}

type Near = { x: number; z: number; w: number; d: number }
const near = ({ x, z, w, d }: Near): Near => ({
  x: x - MIDDLE.x,
  z: z - MIDDLE.z,
  w,
  d,
})
const onPath = ({ x, z }: { x: number; z: number }) =>
  offPath({ x: x + MIDDLE.x, z: z + MIDDLE.z }) < 0.9
const onArea = ({ x, z }: { x: number; z: number }, one: Near, room: number) =>
  Math.abs(x - one.x) < one.w / 2 + room &&
  Math.abs(z - one.z) < one.d / 2 + room

export const kalmarSteel = (parts: Parts, bulbs: Array<Vec>) =>
  steelTrack(
    kalmarTrack(),
    { gauge: 0.7, spine: 0.3, every: 12, from: 30, ...KALMAR_PAINT },
    parts.gloss,
    bulbs,
    (at) => onPath(at) || onArea(at, near(PLATFORMS.kalmar), 0.6),
  )
export const nachtflugSteel = (parts: Parts, bulbs: Array<Vec>) =>
  steelTrack(
    nachtflugTrack(),
    { gauge: 0.6, spine: 0.34, every: 13, from: 30, ...NACHT_PAINT },
    parts.gloss,
    bulbs,
    (at) => onPath(at) || onArea(at, near(PLATFORMS.nachtflug), 0.6),
  )

export function kalmarStation(parts: Parts) {
  const { wood, plain, gloss, brick } = parts
  const { x, z, w, d } = near(PLATFORMS.kalmar)
  const [west, east] = [x - w / 2, x + w / 2]
  const [north, south] = [z - d / 2, z + d / 2]
  const far = -0.4
  wood.box([x, 0, z], [w, 0.1, d], 0, shade(pale, 0.8), GRAIN)
  plain.box([x, 0.1, north + 0.15], [w, 0.02, 0.18], 0, gold)
  for (const px of [west + 0.4, x - 3, x + 3, east - 0.4])
    for (const pz of [far, south - 0.4]) {
      wood.box([px, 0, pz], [0.34, 4.6, 0.34], 0, oak, GRAIN)
      brick.box([px, 0, pz], [0.6, 0.8, 0.6], 0, white, 1.6)
      for (const way of [-1, 1])
        wood.bar([px, 3.4, pz], [px + way * 1.1, 4.5, pz], 0.16, oak)
    }
  for (const pz of [far, south - 0.4])
    wood.bar([west - 0.6, 4.6, pz], [east + 0.6, 4.6, pz], 0.3, oak)
  const middle = (far + south) / 2
  const half = (south - far) / 2 + 0.9
  const ribs = 9
  const hull = (share: number) => 1 - Math.abs(share) ** 3 * 0.45
  const rows = 6
  for (let i = 0; i < ribs * 2; i++) {
    const [a, b] = [i, i + 1].map((n) => n / ribs - 1)
    const at = (share: number, step: number): Vec => {
      const angle = (step / rows) * Math.PI
      const size = hull(share)
      return [
        x + share * (w / 2 + 2.6),
        4.55 + Math.sin(angle) * 3.2 * size + Math.abs(share) ** 4 * 0.9,
        middle - Math.cos(angle) * half * (0.55 + 0.45 * size),
      ]
    }
    for (let step = 0; step < rows; step++) {
      const corners = [
        at(a, step),
        at(b, step),
        at(b, step + 1),
        at(a, step + 1),
      ]
      const angle = ((step + 0.5) / rows) * Math.PI
      const out: Vec = [0, Math.sin(angle), -Math.cos(angle)]
      const paint = shade(oak, 0.95 + ((i * 7 + step * 3) % 5) * 0.09)
      wood.facing(out, corners, paint, (_, n) => [
        n === 1 || n === 2 ? 1 : 0,
        n > 1 ? 1 : 0,
      ])
      wood.facing([0, -out[1], -out[2]], corners, shade(paint, 0.7))
    }
    for (let step = 0; step < rows; step++)
      wood.bar(at(a, step), at(a, step + 1), 0.16, shade(oak, 0.72))
  }
  wood.bar(
    [west - 2.6, 5.6, middle],
    [east + 3.4, 8, middle],
    0.3,
    shade(oak, 0.75),
  )
  for (const lamp of [x - 5, x, x + 5]) {
    gloss.box([lamp, 3.4, z + 0.2], [0.24, 0.36, 0.24], 0, gold)
    plain.bar([lamp, 3.76, z + 0.2], [lamp, 5.6, z + 0.2], 0.04, iron)
  }
  railing(
    wood,
    [
      [west, south],
      [x - 6.4, south],
    ],
    oak,
  )
  railing(
    wood,
    [
      [x - 3.4, south],
      [east, south],
      [east, north + 0.4],
    ],
    oak,
  )
}

const WRECK = { x: 26, z: -14 }
export const SPLASHES: ReadonlyArray<readonly [x: number, z: number]> = [
  [18, -11.6],
  [18, -16.6],
  [12, -11.4],
  [12, -16.8],
]
export function wreck(parts: Parts) {
  const { wood, plain, gloss, stone } = parts
  const { x, z } = WRECK
  const ribs = 11
  for (let i = 0; i <= ribs; i++) {
    const share = i / ribs
    const px = x - 13 + share * 26
    const size = 0.45 + 0.55 * Math.sin(Math.PI * (0.16 + share * 0.72))
    const broken = [0.9, 1.1, 0.7, 1, 0.6, 0.85][i % 6]
    for (const side of [-1, 1]) {
      const spot = (up: number): Vec => [
        px,
        -0.5 + up * 6.4 * size,
        z + side * (3.6 + Math.sin(up * 1.9) * 2.3) * (0.55 + size * 0.5),
      ]
      for (let step = 0; step < 4 * broken; step++)
        wood.bar(spot(step / 4), spot((step + 1) / 4), 0.34, shade(oak, 0.85))
      if (i === ribs) continue
      const next = (up: number): Vec => {
        const nextSize =
          0.45 + 0.55 * Math.sin(Math.PI * (0.16 + ((i + 1) / ribs) * 0.72))
        return [
          px + 26 / ribs,
          -0.5 + up * 6.4 * nextSize,
          z + side * (3.6 + Math.sin(up * 1.9) * 2.3) * (0.55 + nextSize * 0.5),
        ]
      }
      for (let plank = 0; plank < 9; plank++) {
        if ((i * 5 + plank * 3 + (side > 0 ? 2 : 0)) % 7 > 4 - plank * 0.25)
          continue
        const [low, high] = [plank * 0.085, plank * 0.085 + 0.075]
        const paint = shade(oak, 0.95 + ((i + plank * 3) % 4) * 0.12)
        const corners = [spot(low), next(low), next(high), spot(high)]
        for (const out of [-1, 1])
          wood.facing(
            [0, 0, out],
            corners,
            shade(paint, out === side ? 1 : 0.7),
          )
      }
    }
  }
  const mast: Vec = [x + 5, 13, z - 8.2]
  wood.pipe([x + 2, -0.5, z - 5.6], mast, [0.34, 0.2], shade(oak, 1.1), {
    sides: 8,
  })
  wood.bar([x - 1.4, 9.4, z - 7.4], [x + 9.4, 8.4, z - 7.4], 0.2, oak)
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i / 6, (i + 1) / 6]
    const at = (share: number, low: number): Vec => [
      x - 1 + share * 9.6,
      9.2 - share * 0.9 - low * (2.8 + Math.sin(share * 9) * 0.9),
      z - 7.4 + Math.sin(share * 5 + low * 2) * 0.35,
    ]
    for (const out of [-1, 1])
      plain.facing(
        [0, 0, out],
        [at(a, 0), at(b, 0), at(b, 1), at(a, 1)],
        shade(cream, i % 2 ? 0.86 : 0.78),
      )
  }
  const tentacle = (
    [bx, bz]: readonly [number, number],
    way: number,
    high: number,
    curl: number,
    thick: number,
  ) => {
    const skin = tint('#c4663c')
    const pads = tint('#ecc9a0')
    const steps = 22
    const spot = (share: number): Vec => {
      const bend = share * share * curl
      const reach = high * 0.42 * Math.sin(bend) * (0.4 + share)
      return [
        bx + Math.sin(way) * reach,
        -0.8 +
          high *
            Math.sin(Math.min(1.75, share * 1.75)) *
            (1 - 0.3 * share * Math.max(0, curl - 2) * 0.4),
        bz + Math.cos(way) * reach,
      ]
    }
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i / steps, (i + 1) / steps]
      const r = (share: number) => thick * (1 - share * 0.86)
      gloss.pipe(
        spot(a),
        spot(b),
        [r(a), r(b)],
        shade(skin, 1 - (i / steps) * 0.12),
        { sides: 9 },
      )
      const [px, py, pz] = spot((a + b) / 2)
      if (i > 1)
        for (const side of [-0.45, 0.45])
          ball(
            gloss,
            [
              px + Math.sin(way) * r(a) * 0.86 + Math.cos(way) * r(a) * side,
              py,
              pz + Math.cos(way) * r(a) * 0.86 - Math.sin(way) * r(a) * side,
            ],
            r(a) * 0.3,
            pads,
            6,
          )
    }
  }
  tentacle([x + 15, z + 9], -2.5, 10, 3.1, 1.15)
  tentacle([x + 1, z - 11], 0.5, 12.5, 2.9, 1.3)
  tentacle([x - 12, z + 8.6], 2.4, 8.4, 3.2, 0.95)
  tentacle([x - 17, z - 9], 0.9, 9, 2.8, 1)
  tentacle([x + 19, z - 8], -0.9, 7.2, 3.3, 0.85)
  const eye: Vec = [x - 21, 0, z + 5.4]
  turned(
    gloss,
    [eye[0], -1, eye[2]],
    [eye[0], 3.8, eye[2]],
    [
      [0, 2.6],
      [0.25, 2.7],
      [0.6, 2.2],
      [0.85, 1.2],
      [1, 0],
    ],
    tint('#b9582f'),
    12,
  )
  for (const side of [-1, 1]) {
    ball(gloss, [eye[0] + side * 0.95, 1.9, eye[2] + 1.95], 0.62, cream, 9)
    ball(
      gloss,
      [eye[0] + side * 0.95, 1.9, eye[2] + 2.34],
      [0.32, 0.42, 0.32],
      iron,
      8,
    )
  }
  for (const [px, pz, r] of [
    [x - 9, z + 12, 1.1],
    [x + 11, z - 13, 1.5],
    [x + 13, z - 12, 0.8],
    [x - 23, z + 1, 0.9],
  ])
    ball(stone, [px, 0, pz], [r, r * 0.6, r], tint('#8d8a82'), 7)
}

export function kalmarRow(isFirst: boolean) {
  const built = new Builder()
  const [half, y] = [2.32, 0.5]
  const dark = tint('#263038')
  const shell = tint('#3a7f86')
  built.box([0, y - 0.14, 0], [half * 2, 0.24, 1.1], 0, dark)
  built.box([0, 0.06, 0], [1.7, 0.36, 1.2], 0, shade(dark, 0.8))
  for (let i = -3; i < 3; i++) {
    const x = (i + 0.5) * KALMAR.seat
    built.box([x, y + 0.1, -0.44], [0.66, 0.74, 0.16], 0, shell)
    built.box([x, y + 0.84, -0.44], [0.4, 0.12, 0.14], 0, shade(shell, 1.2))
    built.box([x, y + 0.1, -0.12], [0.6, 0.06, 0.5], 0, shade(dark, 1.4))
    built.bar(
      [x - 0.26, y + 0.36, 0.2],
      [x + 0.26, y + 0.36, 0.2],
      0.06,
      orange,
    )
  }
  for (const side of [-1, 1])
    built.box([side * half, y - 0.14, -0.05], [0.08, 0.62, 1.1], 0, shell)
  if (isFirst) {
    turned(
      built,
      [0, 0.34, 0.5],
      [0, 0.24, 1.5],
      [
        [0, 1.15],
        [0.4, 0.95],
        [0.8, 0.5],
        [1, 0.1],
      ],
      tint('#c4663c'),
      12,
    )
    for (const side of [-1, 1]) {
      ball(built, [side * 0.52, 0.98, 1.12], 0.2, cream, 8)
      ball(built, [side * 0.54, 1.02, 1.27], 0.1, dark, 6)
      for (const x of [1.35, 1.95]) {
        const spot = (share: number): Vec => [
          side * (x + Math.sin(share * 2.6) * 0.24),
          0.36 + Math.sin(share * 3) * 0.3 - share * 0.24,
          0.5 + share * 0.9,
        ]
        for (let i = 0; i < 5; i++)
          built.pipe(
            spot(i / 5),
            spot((i + 1) / 5),
            [0.19 - i * 0.03, 0.16 - i * 0.03],
            tint('#c4663c', i % 2 ? 1 : 0.86),
          )
      }
    }
  }
  return built.geometry()
}

export function nachtflugRow(isFirst: boolean) {
  const built = new Builder()
  const body = tint('#8c2f38')
  const wing = tint('#3b3f4a')
  const { inner, outer } = NACHTFLUG
  built.box([0, 0.02, 0], [0.86, 0.5, 1.6], 0, body)
  built.box([0, 0.5, 0], [0.6, 0.1, 1.5], 0, gold)
  for (const side of [-1, 1]) {
    const corners = (y: number): Array<Vec> => [
      [side * 0.4, y, 0.7],
      [side * 0.4, y, -0.7],
      [side * (outer + 0.5), y, -0.72],
      [side * (outer + 0.5), y, -0.2],
    ]
    built.facing([0, 1, 0], corners(0.04), wing)
    built.facing([0, -1, 0], corners(-0.05), shade(wing, 0.7))
    built.bar([side * 0.4, 0, 0.7], [side * (outer + 0.5), 0, -0.2], 0.12, body)
    for (const x of [inner, outer]) {
      built.box(
        [side * x, 0.04, -0.42],
        [0.64, 0.86, 0.15],
        0,
        shade(wing, 1.35),
      )
      built.box(
        [side * x, 0.04, -0.12],
        [0.58, 0.05, 0.46],
        0,
        shade(wing, 0.8),
      )
      for (const way of [-0.17, 0.17])
        built.bar(
          [side * x + way, 0.86, -0.34],
          [side * x + way, 0.36, 0.14],
          0.07,
          red,
        )
    }
  }
  if (isFirst) {
    turned(
      built,
      [0, 0.3, 0.7],
      [0, 0.2, 2.1],
      [
        [0, 0.46],
        [0.3, 0.5],
        [0.7, 0.34],
        [1, 0.04],
      ],
      body,
      10,
    )
    for (const side of [-1, 1]) {
      built.pipe(
        [side * 0.26, 0.6, 1],
        [side * 0.5, 1.15, 0.6],
        [0.11, 0.01],
        cream,
      )
      ball(built, [side * 0.27, 0.5, 1.45], 0.1, gold, 6)
    }
  }
  return built.geometry()
}

export function nachtflugStation(parts: Parts) {
  const { wood, brick, tiles, plaster, glass, plain } = parts
  const { x, z, w, d } = near(PLATFORMS.nachtflug)
  const track = nachtflugTrack().spots[0].z
  const [north, south] = [track - 3.6, z + d / 2]
  const [west, east] = [x - w / 2 - 1, x + w / 2 + 1]
  wood.box([x, 0, z], [w, 0.1, d], 0, shade(pale, 0.7), GRAIN)
  plain.box([x, 0.1, z - d / 2 + 0.16], [w, 0.02, 0.18], 0, gold)
  const wall = (at: Vec, size: Vec) => brick.box(at, size, 0, white, 1.6)
  wall([x, 0, north], [east - west, 2.2, 0.5])
  plaster.box([x, 2.2, north], [east - west, 2.6, 0.42], 0, cream, 2.4)
  for (let i = 0; i <= 10; i++) {
    const px = west + (i / 10) * (east - west)
    for (const side of [-0.23, 0.23])
      wood.bar([px, 2.2, north + side], [px, 4.8, north + side], 0.18, oak)
    if (i < 10 && i % 3 === 1)
      for (const side of [-0.23, 0.23])
        wood.bar(
          [px, 2.2, north + side],
          [px + 2.2, 4.8, north + side],
          0.15,
          oak,
        )
  }
  for (const y of [2.25, 3.5, 4.75])
    for (const side of [-0.23, 0.23])
      wood.bar([west, y, north + side], [east, y, north + side], 0.2, oak)
  for (const px of [west + 0.5, x - 4, x + 4, east - 0.5]) {
    brick.box([px, 0, south - 0.3], [0.7, 3, 0.7], 0, white, 1.6)
    wood.box([px, 3, south - 0.3], [0.3, 1.8, 0.3], 0, oak, GRAIN)
    for (const way of [-1, 1])
      wood.bar(
        [px, 3.4, south - 0.3],
        [px + way * 1.4, 4.8, south - 0.3],
        0.18,
        oak,
      )
  }
  wood.bar([west, 4.8, south - 0.3], [east, 4.8, south - 0.3], 0.3, oak)
  const middle = (north + south) / 2
  const half = (south - north) / 2 + 0.8
  const high = 5.4
  const [a, b] = [west - 0.7, east + 0.7]
  for (const side of [-1, 1]) {
    const corners: Array<Vec> = [
      [a, 4.7, middle + side * half],
      [b, 4.7, middle + side * half],
      [b - 2.6, 4.7 + high, middle],
      [a + 2.6, 4.7 + high, middle],
    ]
    const uv = (_: Vec, i: number) =>
      [i === 1 || i === 2 ? (b - a) / 2.2 : 0, i > 1 ? 3.4 : 0] as const
    tiles.facing([0, 1, 0], corners, slate, uv)
    wood.facing(
      [0, -1, 0],
      corners.map(([px, y, pz]) => [px, y - 0.12, pz] as const),
      shade(oak, 0.7),
    )
  }
  for (const [end, inward] of [
    [a, a + 2.6],
    [b, b - 2.6],
  ])
    tiles.facing(
      [end - inward, 1, 0],
      [
        [end, 4.7, middle - half],
        [end, 4.7, middle + half],
        [inward, 4.7 + high, middle],
      ],
      slate,
      ([, y, pz]) => [pz / 2.2, y / 2.2],
    )
  tiles.pipe(
    [a + 2.6, 4.75 + high, middle],
    [b - 2.6, 4.75 + high, middle],
    0.2,
    tint('#d08a5a'),
  )
  for (const [px, pz, r, tall] of [
    [west - 0.6, south + 0.2, 1.9, 7.4],
    [east + 0.6, south + 0.2, 1.9, 6.2],
    [west - 0.6, north - 0.4, 1.6, 9.6],
    [east + 0.6, north - 0.4, 1.6, 8.2],
  ])
    tower(parts, [px, 0, pz], r, tall)
  for (const px of [x - 7, x, x + 7])
    glass.box([px, 3.1, north + 0.3], [0.9, 1.2, 0.08], 0, white)
}

export function tower(
  { brick, tiles, wood, glass, gloss }: Parts,
  [x, y, z]: Vec,
  r: number,
  high: number,
  roof: Tint = slate,
) {
  const sides = 14
  brick.pipe([x, y, z], [x, y + high, z], [r * 1.06, r], white, { sides })
  brick.pipe([x, y + high - 0.9, z], [x, y + high, z], [r, r * 1.16], white, {
    sides,
  })
  brick.pipe([x, y + high, z], [x, y + high + 0.9, z], r * 1.16, white, {
    sides,
  })
  wood.pipe([x, y + high + 0.86, z], [x, y + high + 1.02, z], r * 1.3, oak, {
    sides,
  })
  turned(
    tiles,
    [x, y + high + 0.9, z],
    [x, y + high + 0.9 + r * 2.9, z],
    [
      [0, r * 1.42],
      [0.16, r * 1.02],
      [1, 0],
    ],
    roof,
    sides,
  )
  const tip = y + high + 0.9 + r * 2.9
  gloss.bar([x, tip - 0.2, z], [x, tip + 1.3, z], 0.07, iron)
  ball(gloss, [x, tip + 0.3, z], 0.16, gold, 7)
  striped(
    gloss,
    [x, tip + 0.75, z],
    [
      [0.02, 0],
      [0.02, 0.5],
    ],
    [gold],
    { sides: 4 },
  )
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4
    for (const up of [high * 0.45, high * 0.78])
      glass.box(
        [x + Math.sin(angle) * r, y + up, z + Math.cos(angle) * r],
        [0.42, 0.9, 0.16],
        angle,
        white,
      )
  }
}
