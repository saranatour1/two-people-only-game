import { Builder, shade, tint } from '../../outdoors/builder.ts'
import type { Tint, Vec } from '../../outdoors/builder'
import { SCAN_REPEATS_EVERY_M, Wall, pane } from '../../outdoors/wall.ts'

export type Parts = Record<
  | 'wood'
  | 'gloss'
  | 'brick'
  | 'plaster'
  | 'tiles'
  | 'plain'
  | 'glass'
  | 'stone',
  Builder
>
export const newParts = (): Parts => ({
  wood: new Builder(),
  gloss: new Builder(),
  brick: new Builder(),
  plaster: new Builder(),
  tiles: new Builder(),
  plain: new Builder(),
  glass: new Builder(),
  stone: new Builder(),
})

export const TILE = SCAN_REPEATS_EVERY_M

export function sheltered<T>(parts: Parts, make: () => T) {
  const all = Object.values(parts)
  all.forEach((part) => (part.mark = 0))
  const made = make()
  all.forEach((part) => (part.mark = 1))
  return made
}

export function windowAt(
  parts: Parts,
  [x, y, z]: Vec,
  [wide, high]: readonly [number, number],
  facing: number,
) {
  const [dx, dz] = [
    (-Math.cos(facing) * wide) / 2,
    (Math.sin(facing) * wide) / 2,
  ]
  const wall = new Wall([x - dx, z - dz], [x + dx, z + dz], y)
  const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + y))
  pane(parts, wall, [0, wide], [0, high], 'framed', seed, 0)
}

export function turned(
  built: Builder,
  from: Vec,
  to: Vec,
  radii: ReadonlyArray<readonly [share: number, r: number]>,
  paint: Tint | ((index: number) => Tint),
  sides = 10,
) {
  const at = (share: number): Vec => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ]
  for (let i = 1; i < radii.length; i++) {
    const [[a, r0], [b, r1]] = [radii[i - 1], radii[i]]
    const color = typeof paint === 'function' ? paint(i - 1) : paint
    if (Math.abs(a - b) < 0.0001) {
      ring(built, at(a), to[1] > from[1], r0, r1, color, sides)
      continue
    }
    built.pipe(
      at(a),
      at(b),
      [Math.max(r0, 0.001), Math.max(r1, 0.001)],
      color,
      {
        sides,
      },
    )
  }
}

export function ring(
  built: Builder,
  [x, y, z]: Vec,
  isUp: boolean,
  r0: number,
  r1: number,
  paint: Tint | ((index: number) => Tint),
  sides = 24,
) {
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / sides) * Math.PI * 2)
    const on = (r: number, angle: number): Vec => [
      x + Math.sin(angle) * r,
      y,
      z + Math.cos(angle) * r,
    ]
    built.facing(
      [0, isUp ? 1 : -1, 0],
      r0 < 0.01
        ? [on(r1, a), on(r1, b), [x, y, z]]
        : r1 < 0.01
          ? [on(r0, a), on(r0, b), [x, y, z]]
          : [on(r0, a), on(r0, b), on(r1, b), on(r1, a)],
      typeof paint === 'function' ? paint(i) : paint,
    )
  }
}

export function ball(
  built: Builder,
  [x, y, z]: Vec,
  r: Vec | number,
  paint: Tint,
  sides = 8,
  steps = 6,
) {
  const [wide, high] = typeof r === 'number' ? [r, r] : [r[0], r[1]]
  turned(
    built,
    [x, y - high, z],
    [x, y + high, z],
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = (i / steps) * Math.PI
      return [(1 - Math.cos(angle)) / 2, Math.sin(angle) * wide] as const
    }),
    paint,
    sides,
  )
}

export function striped(
  built: Builder,
  [x, y, z]: Vec,
  rings: ReadonlyArray<readonly [r: number, y: number]>,
  paints: ReadonlyArray<Tint>,
  { sides = 24, flat = false } = {},
) {
  const on = ([r, up]: readonly [number, number], i: number): Vec => {
    const angle = (i / sides) * Math.PI * 2
    return [x + Math.sin(angle) * r, y + up, z + Math.cos(angle) * r]
  }
  for (let step = 1; step < rings.length; step++)
    for (let i = 0; i < sides; i++) {
      const angle = ((i + 0.5) / sides) * Math.PI * 2
      const [a, b] = [rings[step - 1], rings[step]]
      const paint =
        paints[flat ? (step - 1) % paints.length : i % paints.length]
      const slope = Math.atan2(a[0] - b[0], b[1] - a[1])
      const out: Vec = [
        Math.sin(angle) * Math.cos(slope),
        Math.sin(slope),
        Math.cos(angle) * Math.cos(slope),
      ]
      const corners =
        b[0] < 0.01
          ? [on(a, i), on(a, i + 1), on(b, i)]
          : [on(a, i), on(a, i + 1), on(b, i + 1), on(b, i)]
      built.facing(out, corners, paint)
      built.facing(
        [-out[0], -out[1], -out[2]],
        corners.map(
          ([px, py, pz]) =>
            [
              px - out[0] * 0.03,
              py - out[1] * 0.03,
              pz - out[2] * 0.03,
            ] as const,
        ),
        shade(paint, 0.72),
      )
    }
}

export const PAINT = {
  oak: tint('#6d5038'),
  pale: tint('#d9bd92'),
  white: tint('#ffffff'),
  cream: tint('#f4ead2'),
  iron: tint('#2c3130'),
  red: tint('#b03a30'),
  gold: tint('#d9a441'),
  teal: tint('#2b7f84'),
  heather: tint('#7a3f73'),
  leaf: tint('#4d7a49'),
  sand: tint('#cdae7c'),
  slate: tint('#56636a'),
  steel: tint('#9aa0a3'),
  sky: tint('#6fb0c9'),
  orange: tint('#dd7f35'),
} as const

export function railing(
  built: Builder,
  line: ReadonlyArray<readonly [number, number]>,
  paint: Tint,
  high = 1,
) {
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
    const long = Math.hypot(bx - ax, bz - az)
    const count = Math.max(1, Math.ceil(long / 1.8))
    for (let n = i === 1 ? 0 : 1; n <= count; n++) {
      const [x, z] = [
        ax + ((bx - ax) * n) / count,
        az + ((bz - az) * n) / count,
      ]
      built.bar([x, 0, z], [x, high, z], 0.07, paint)
    }
    for (const y of [high, high * 0.52])
      built.bar([ax, y, az], [bx, y, bz], 0.06, paint)
  }
}
