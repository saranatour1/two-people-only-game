import { MathUtils, Vector3 } from 'three'
import type { HairstyleId } from '../../../../convex/lib/look'
import type { Clay, Slot } from './clay'
import { HEAD, NOD_SHARE, headAt, lineOn, listed } from './shape'
import type { Surface } from './shape'

const { lerp, smoothstep } = MathUtils
const HEAD_HEIGHT = HEAD.top - HEAD.low
const upAt = (share: number) => HEAD.low + HEAD_HEIGHT * share

type Edge = (angle: number) => number
const around = (angle: number, every: number, shift: number) =>
  MathUtils.euclideanModulo((angle + shift) / every, 1)
const waves = (angle: number, every: number, deep: number, shift = 0) =>
  deep * (1 - Math.sqrt(1 - (2 * around(angle, every, shift) - 1) ** 2))
const points = (angle: number, every: number, deep: number, shift = 0) =>
  deep * Math.abs(2 * around(angle, every, shift) - 1) ** 0.8

type Hairstyle = {
  edge: Edge
  thick: number
  flare?: number
  strands?: ReadonlyArray<
    readonly [angle: number, from: number, to: number, bend?: number]
  >
  more?: (clay: Clay, surface: Surface) => void
}

const HAIR: Record<HairstyleId, Hairstyle> = {
  bob: {
    edge: (angle) =>
      lerp(
        0.65 + waves(angle, 0.3, 0.05, 0.15),
        0.06 + waves(angle, 0.5, 0.04),
        smoothstep(Math.abs(angle), 1.12, 1.2),
      ),
    thick: 0.055,
    flare: 0.05,
    strands: [
      [1.35, 0.12, 0.5],
      [-1.35, 0.12, 0.5],
      [2.3, 0.1, 0.6],
      [-2.3, 0.1, 0.55],
      [3.1, 0.1, 0.45],
    ],
  },
  curtain: {
    edge: (angle) => {
      const side = Math.abs(angle)
      const front = lerp(0.94, 0.46, smoothstep(side, 0.02, 1) ** 0.8)
      const back = -0.28 + points(angle, 0.42, 0.06)
      return lerp(front, back, smoothstep(side, 1.05, 1.14))
    },
    thick: 0.05,
    flare: 0.05,
    strands: [
      [1.2, -0.1, 0.45],
      [-1.2, -0.1, 0.4],
      [1.8, -0.2, 0.3],
      [-1.8, -0.2, 0.35],
      [2.6, -0.2, 0.4],
      [-2.6, -0.2, 0.3],
      [3.1, -0.15, 0.6],
    ],
  },
  messy: {
    edge: (angle) => {
      const side = Math.abs(angle)
      const fringe = 0.68 + 0.05 * angle + points(angle, 0.36, 0.13, 0.1)
      const ears = 0.44 + points(angle, 0.3, 0.08)
      const back = 0.2 + points(angle, 0.4, 0.1)
      return lerp(
        lerp(fringe, ears, smoothstep(side, 0.8, 0.95)),
        back,
        smoothstep(side, 1.7, 2.1),
      )
    },
    thick: 0.05,
    strands: [
      [1.4, 0.6, 0.85],
      [-1.4, 0.6, 0.8],
      [2.6, 0.4, 0.8],
      [-2.6, 0.35, 0.7],
    ],
    more(clay) {
      for (const [x, z, lean, tall] of [
        [0, 0.02, 0.06, 0.15],
        [0.14, 0, 0.12, 0.12],
        [-0.13, 0.03, -0.06, 0.13],
        [-0.25, -0.03, -0.13, 0.1],
        [0.05, -0.16, 0.05, 0.12],
        [0.25, -0.05, 0.13, 0.08],
      ]) {
        const y = HEAD.top - (x / HEAD.w) ** 2 * 0.2
        clay.tube(
          [
            { at: [x, y - 0.03, z], w: 0.085, d: 0.075 },
            {
              at: [x + lean * 0.4, y + 0.035 + tall * 0.35, z],
              w: 0.058,
              d: 0.05,
            },
            { at: [x + lean * 1.3, y + 0.04 + tall, z - 0.01], w: 0.008 },
          ],
          'locks',
          NOD_SHARE,
        )
      }
    },
  },
  pony: {
    edge: (angle) => {
      const side = Math.abs(angle)
      const front =
        lerp(0.9, 0.5, smoothstep(angle, -0.5, 0.85)) -
        0.14 * smoothstep(-angle, 0.5, 0.85)
      const ears = (angle > 0 ? 0.3 : 0.4) + points(angle, 0.3, 0.05)
      return lerp(
        lerp(front, ears, smoothstep(side, 0.86, 0.95)),
        0.12,
        smoothstep(side, 1.5, 1.9),
      )
    },
    thick: 0.045,
    strands: [
      [1.5, 0.35, 0.65, 0.5],
      [-1.5, 0.45, 0.7, -0.5],
      [2.4, 0.25, 0.7, 0.4],
      [-2.4, 0.25, 0.7, -0.4],
    ],
    more(clay) {
      const [y, z] = [HEAD.low + 0.3, -HEAD.d - 0.04]
      clay.ball([0.16, y, z - 0.02], [0.062, 0.062, 0.05], 'accent', NOD_SHARE)
      clay.tube(
        [
          { at: [0.19, y + 0.01, z - 0.05], w: 0.05 },
          { at: [0.31, y + 0.02, z - 0.1], w: 0.105 },
          { at: [0.42, y - 0.13, z - 0.08], w: 0.1 },
          { at: [0.47, y - 0.32, z - 0.01], w: 0.012 },
        ],
        'locks',
        NOD_SHARE,
      )
    },
  },
  buns: {
    edge: (angle) => {
      const side = Math.abs(angle)
      return lerp(
        0.7 + waves(angle, 0.42, 0.09, 0.21),
        0.42 - 0.2 * smoothstep(side, 1.7, 2.2),
        smoothstep(side, 0.84, 1),
      )
    },
    thick: 0.042,
    strands: [[3.1, 0.3, 0.95]],
    more(clay) {
      for (const side of [1, -1]) {
        const [x, y] = [side * HEAD.w * 0.68, HEAD.top + 0.075]
        clay.ball([x, y, -0.03], [0.15, 0.14, 0.14], 'locks', NOD_SHARE)
        clay.tube(
          Array.from({ length: 12 }, (_, i) => {
            const angle = (i / 11) * Math.PI * 1.5
            const out = 0.075 * (1 - i / 16)
            return {
              at: [
                x + Math.cos(angle) * out,
                y + 0.01 + Math.sin(angle) * out,
                0.102 + i * 0.001,
              ] as const,
              w: 0.005,
            }
          }),
          'ink',
          NOD_SHARE,
          6,
        )
      }
    },
  },
  curls: {
    edge: (angle) => lerp(0.74, 0.34, smoothstep(Math.abs(angle), 0.7, 1)),
    thick: 0.035,
    more(clay, surface) {
      const curl = (up: number, angle: number, size: number) =>
        clay.ball(
          listed(surface(upAt(up), angle, 0.01)),
          [size, size, size],
          'locks',
          NOD_SHARE,
        )
      for (let i = -3; i <= 3; i++) curl(i % 2 ? 0.77 : 0.8, i * 0.26, 0.1)
      for (const [up, count, size, shift] of [
        [0.42, 13, 0.11, 0],
        [0.62, 13, 0.115, 0.2],
        [0.8, 12, 0.12, 0],
      ])
        for (let i = 0; i < count; i++) {
          const angle = ((i + shift) / count) * Math.PI * 2 - Math.PI
          if (Math.abs(angle) > 0.92) curl(up, angle, size)
        }
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2
        clay.ball(
          [
            Math.sin(angle) * HEAD.w * 0.62,
            HEAD.top + 0.035,
            Math.cos(angle) * HEAD.d * 0.6,
          ],
          [0.125, 0.115, 0.12],
          'locks',
          NOD_SHARE,
        )
      }
      clay.ball([0, HEAD.top + 0.07, 0], [0.16, 0.12, 0.16], 'locks', NOD_SHARE)
    },
  },
  buzz: {
    edge: (angle) => lerp(0.82, 0.4, smoothstep(Math.abs(angle), 0.82, 1.25)),
    thick: 0.014,
  },
}

export function shell(
  clay: Clay,
  edge: Edge,
  thick: number,
  slot: Slot,
  flare = 0,
): Surface {
  const widest = upAt(0.52)
  const surface: Surface = (y, angle, out = 0) => {
    const hangs = Math.abs(angle) > 0.8
    const below = hangs ? (flare * Math.max(0, widest - y)) / HEAD_HEIGHT : 0
    const at = headAt(
      hangs ? Math.max(y, widest) : y,
      angle,
      out + thick + below,
    )
    return at.setY(y)
  }
  const inside = [
    [0.2, -1.3],
    [0.09, -1.15],
    [0.02, -1],
    [0, -0.7],
    [0.004, -0.3],
  ]
  const outside = 20
  const rows = inside.length + outside
  const top = HEAD.top + thick
  clay.turned(
    rows,
    128,
    (up, angle) => {
      const i = Math.round(up * (rows - 1))
      const low = upAt(edge(angle))
      const own = { u: 0, v: 0, pull: NOD_SHARE }
      if (i < inside.length) {
        const [rise, out] = inside[i]
        const y = Math.min(low + rise * HEAD_HEIGHT, HEAD.top - 0.01)
        return { ...own, at: surface(y, angle, out * thick) }
      }
      const share = (i - inside.length) / (outside - 1)
      if (share === 1) return { ...own, at: new Vector3(0, top, 0) }
      const y = lerp(low + 0.02, top, Math.sin((share * Math.PI) / 2))
      const under =
        y > widest
          ? HEAD.low + (HEAD_HEIGHT * (y - HEAD.low)) / (top - HEAD.low)
          : y
      return { ...own, at: surface(under, angle).setY(y) }
    },
    slot,
  )
  return surface
}

export const hairHeight = (style: HairstyleId | null | undefined) =>
  style ? HAIR[style].thick : 0

export function hair(clay: Clay, style: HairstyleId, capped: boolean) {
  const { edge, thick, flare, strands = [], more } = HAIR[style]
  const surface = shell(
    clay,
    edge,
    capped ? Math.min(0.03, thick) : thick,
    'locks',
    flare,
  )
  for (const [angle, from, to, bend = 0] of strands)
    lineOn(
      clay,
      surface,
      [0, 0.25, 0.5, 0.75, 1].map(
        (share) =>
          [upAt(lerp(from, to, share)), angle + bend * share ** 2] as const,
      ),
      () => NOD_SHARE,
    )
  if (!capped) more?.(clay, surface)
}
