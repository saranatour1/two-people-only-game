import { Vector3 } from 'three'
import type { Look, PersonId } from '../../../../convex/lib/look'
import type { Clay } from './clay'
import { hair, hairHeight, shell } from './hair'
import { EYE_HEIGHT, HEAD, NOD_SHARE, headAt, headWidth, listed } from './shape'

/** Draws it, where `top` is as high as the head and its hair are. */
type Top = (clay: Clay, top: number) => void
/** On top of the head, `side` to its left and `ahead` to the front. */
const onTop = (top: number, side = 0, ahead = 0, sunk = 0.01) => {
  let y = HEAD.top
  const out = Math.hypot(side, (ahead * HEAD.w) / HEAD.d)
  while (y > EYE_HEIGHT && headWidth(y) < out) y -= 0.004
  return [side, y + top - HEAD.top - sunk, ahead] as [number, number, number]
}

const TOPS: Partial<Record<PersonId, Top>> = {
  sprout(clay, top) {
    const [x, y, z] = onTop(top, 0, 0, 0.02)
    clay.tube(
      [
        { at: [x, y, z], w: 0.016 },
        { at: [x + 0.004, y + 0.07, z], w: 0.013 },
        { at: [x, y + 0.11, z], w: 0.013 },
      ],
      'hair',
      NOD_SHARE,
    )
    clay.ball(
      [0.085, y + 0.15, 0],
      [0.095, 0.022, 0.05],
      'hair',
      NOD_SHARE,
      [0, 0, 0.5],
    )
    clay.ball(
      [-0.07, y + 0.135, 0.01],
      [0.078, 0.02, 0.043],
      'hair',
      NOD_SHARE,
      [0, 0, -0.4],
    )
  },
  drop(clay, top) {
    const y = top
    clay.tube(
      [
        { at: [0, y - 0.06, 0], w: 0.075 },
        { at: [0.005, y - 0.01, -0.005], w: 0.052 },
        { at: [0.03, y + 0.035, -0.01], w: 0.034 },
        { at: [0.07, y + 0.05, -0.01], w: 0.02 },
      ],
      'skin',
      NOD_SHARE,
    )
  },
  flop(clay, top) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(top, side * 0.13, -0.01, 0.03)
      clay.tube(
        [
          { at: [x, y, z], w: 0.04, d: 0.032 },
          { at: [x + side * 0.05, y + 0.12, z], w: 0.055, d: 0.032 },
          { at: [x + side * 0.12, y + 0.15, z], w: 0.06, d: 0.032 },
          { at: [x + side * 0.185, y + 0.07, z + 0.01], w: 0.064, d: 0.032 },
          { at: [x + side * 0.2, y - 0.05, z + 0.02], w: 0.056, d: 0.03 },
        ],
        'hair',
        NOD_SHARE,
      )
    }
  },
  honey(clay, top) {
    for (const side of [1, -1]) {
      const [x, y] = onTop(top, side * 0.18, 0, 0)
      clay.ball([x, y + 0.02, 0], [0.078, 0.078, 0.045], 'hair', NOD_SHARE)
      clay.ball([x, y + 0.02, 0.03], [0.046, 0.046, 0.026], 'accent', NOD_SHARE)
    }
  },
  imp(clay, top) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(top, side * 0.14, 0.03, 0.02)
      clay.tube(
        [
          { at: [x, y, z], w: 0.042 },
          { at: [x + side * 0.02, y + 0.055, z], w: 0.03 },
          { at: [x + side * 0.015, y + 0.1, z], w: 0.014 },
        ],
        'hair',
        NOD_SHARE,
      )
    }
  },
  moth(clay, top) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(top, side * 0.07, 0.04, 0.02)
      clay.tube(
        [
          { at: [x, y, z], w: 0.012 },
          { at: [x + side * 0.03, y + 0.1, z], w: 0.011 },
          { at: [x + side * 0.09, y + 0.17, z + 0.02], w: 0.011 },
        ],
        'hair',
        NOD_SHARE,
      )
      clay.ball(
        [x + side * 0.1, y + 0.185, z + 0.025],
        [0.036, 0.036, 0.036],
        'hair',
        NOD_SHARE,
      )
    }
  },
  toadstool(clay, top) {
    const y = top - 0.07
    const [wide, deep, tall] = [0.5, 0.45, 0.27]
    const dome = (up: number) => Math.sqrt(Math.max(0, 1 - up ** 2))
    clay.tube(
      [0, 0.12, 0.35, 0.6, 0.8, 0.94].map((up) => ({
        at: [0, y + up * tall, -0.01] as const,
        w: wide * dome(up),
        d: deep * dome(up),
      })),
      'hair',
      NOD_SHARE,
      40,
    )
    for (const [angle, up, size] of [
      [0.35, 0.4, 0.07],
      [-0.6, 0.55, 0.06],
      [1.5, 0.45, 0.065],
      [-1.7, 0.35, 0.07],
      [2.7, 0.5, 0.075],
      [-0.1, 0.86, 0.055],
    ]) {
      const out = dome(up)
      const tilt = Math.atan2(up * tall * 2.6, out * wide)
      clay.ball(
        [
          Math.sin(angle) * out * wide,
          y + up * tall,
          Math.cos(angle) * out * deep - 0.01,
        ],
        [size, size, 0.014],
        'accent',
        NOD_SHARE,
        // Flat on the cap: first up, then around.
        yawed(-tilt, angle),
      )
    }
  },
  cloud(clay, top) {
    const y = top
    for (const [x, up, z, size] of [
      [0, 0.02, 0, 0.13],
      [0.14, -0.03, 0.01, 0.1],
      [-0.14, -0.02, 0, 0.11],
      [0.06, -0.01, 0.11, 0.085],
      [-0.08, -0.02, 0.1, 0.08],
      [0.05, -0.02, -0.12, 0.1],
      [-0.09, -0.04, -0.12, 0.09],
      [0.23, -0.12, -0.02, 0.075],
      [-0.23, -0.12, -0.02, 0.08],
    ])
      clay.ball([x, y + up, z], [size, size * 0.85, size], 'hair', NOD_SHARE)
  },
  daisy(clay, top) {
    const [, y] = onTop(top)
    clay.tube(
      [
        { at: [0, y - 0.01, 0], w: 0.014 },
        { at: [0.01, y + 0.06, 0], w: 0.013 },
        { at: [0.02, y + 0.1, 0.02], w: 0.013 },
      ],
      'skin',
      NOD_SHARE,
    )
    const middle = [0.02, y + 0.17, 0.035] as const
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + 0.2
      clay.ball(
        [
          middle[0] + Math.sin(angle) * 0.072,
          middle[1] + Math.cos(angle) * 0.072,
          middle[2],
        ],
        [0.034, 0.048, 0.017],
        'hair',
        NOD_SHARE,
        [0, 0, -angle],
      )
    }
    clay.ball(
      [...middle.slice(0, 2), middle[2] + 0.012] as [number, number, number],
      [0.038, 0.038, 0.022],
      'accent',
      NOD_SHARE,
    )
  },
  dino(clay, top) {
    // From the crown down the back of the head.
    for (const [low, size] of [
      [-0.01, 0.085],
      [0.17, 0.1],
      [0.36, 0.09],
    ]) {
      const y = top - low
      const out = low > 0 ? headAt(HEAD.top - low, Math.PI).z : 0
      const [up, back] = low > 0 ? [0.5, 0.85] : [1, 0.1]
      const at = (far: number) =>
        [0, y + up * far, out - back * far] as [number, number, number]
      clay.tube(
        [
          { at: at(-0.03), w: 0.034, d: size },
          { at: at(size * 0.5), w: 0.027, d: size * 0.62 },
          { at: at(size), w: 0.014, d: size * 0.2 },
        ],
        'hair',
        NOD_SHARE,
      )
    }
  },
  swirl(clay, top) {
    const y = top - 0.05
    // Round and round, and smaller each time.
    const turns = 34
    clay.tube(
      Array.from({ length: turns }, (_, i) => {
        const share = i / (turns - 1)
        const angle = share * Math.PI * 2 * 2.6
        const out = 0.15 * (1 - share) ** 0.8
        return {
          at: [
            Math.sin(angle) * out,
            y + share * 0.25,
            Math.cos(angle) * out,
          ] as const,
          w: 0.085 * (1 - share * 0.75),
        }
      }),
      'hair',
      NOD_SHARE,
    )
  },
  tuft(clay, top) {
    const [, y] = onTop(top)
    for (const [side, up, lean] of [
      [0, 0.17, 0.03],
      [0.05, 0.12, 0.09],
      [-0.05, 0.13, -0.07],
    ])
      clay.tube(
        [
          { at: [side, y - 0.02, 0], w: 0.026 },
          { at: [side + lean * 0.4, y + up * 0.6, 0], w: 0.022 },
          { at: [side + lean, y + up, 0.01], w: 0.009 },
        ],
        'hair',
        NOD_SHARE,
      )
  },
  pear(clay, top) {
    const [, y] = onTop(top)
    clay.tube(
      [
        { at: [0, y - 0.02, 0], w: 0.022 },
        { at: [0.012, y + 0.06, 0], w: 0.018 },
        { at: [0.035, y + 0.11, 0], w: 0.022 },
      ],
      'accent',
      NOD_SHARE,
    )
    clay.ball(
      [-0.075, y + 0.06, 0],
      [0.085, 0.02, 0.045],
      'hair',
      NOD_SHARE,
      [0, 0, -0.35],
    )
  },
  star(clay, top) {
    const [, y] = onTop(top)
    clay.tube(
      [
        { at: [0, y - 0.01, 0], w: 0.011 },
        { at: [0.015, y + 0.08, 0], w: 0.01 },
        { at: [0, y + 0.13, 0], w: 0.01 },
      ],
      'skin',
      NOD_SHARE,
    )
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2
      const at = (far: number) =>
        [Math.sin(angle) * far, y + 0.2 + Math.cos(angle) * far, 0] as const
      clay.tube(
        [
          { at: at(0), w: 0.045, d: 0.026 },
          { at: at(0.05), w: 0.027, d: 0.02 },
          { at: at(0.09), w: 0.009, d: 0.01 },
        ],
        'hair',
        NOD_SHARE,
      )
    }
  },
  bow(clay, top) {
    const [x, y, z] = onTop(top, 0.12, 0.07, -0.02)
    for (const side of [1, -1])
      clay.tube(
        [
          { at: [x + side * 0.012, y - side * 0.004, z], w: 0.022, d: 0.02 },
          {
            at: [x + side * 0.055, y - side * 0.02 + 0.01, z],
            w: 0.052,
            d: 0.028,
          },
          {
            at: [x + side * 0.1, y - side * 0.035 + 0.012, z],
            w: 0.064,
            d: 0.026,
          },
        ],
        'hair',
        NOD_SHARE,
      )
    clay.ball([x, y, z + 0.008], [0.03, 0.033, 0.03], 'accent', NOD_SHARE)
  },
  beanie(clay, top) {
    const low = 0.72
    const cap = shell(clay, () => low, 0.035, 'hair')
    // Rounder than the head in it.
    clay.ball(
      [0, HEAD.top - 0.04, 0],
      [HEAD.w * 0.86, 0.19, HEAD.d * 0.86],
      'hair',
      NOD_SHARE,
    )
    const y = HEAD.low + (HEAD.top - HEAD.low) * (low + 0.045)
    const rounds = 40
    clay.tube(
      Array.from({ length: rounds + 2 }, (_, i) => ({
        at: listed(cap(y, (i / rounds) * Math.PI * 2 - Math.PI)),
        w: 0.024,
        d: 0.05,
      })),
      'accent',
      NOD_SHARE,
      12,
    )
    clay.ball([0, top + 0.2, 0], [0.085, 0.085, 0.085], 'accent', NOD_SHARE)
  },
}

/** These cover the head, so there is little room for hair below them. */
const HATS_OVER_HAIR: ReadonlyArray<PersonId> = ['toadstool', 'beanie']

/** Whatever that person has on their head, and their hair. */
export function onHead(
  clay: Clay,
  { person, hairstyle }: Pick<Look, 'person' | 'hairstyle'>,
) {
  const capped = HATS_OVER_HAIR.includes(person)
  if (hairstyle) hair(clay, hairstyle, capped)
  TOPS[person]?.(clay, HEAD.top + (capped ? 0 : hairHeight(hairstyle)))
}

/** Euler angles for leaning back by `pitch` and then turning by `yaw`. */
function yawed(pitch: number, yaw: number): [number, number, number] {
  const ahead = new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    -Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  )
  // Turns +z to `ahead`, first around x and then around y.
  const y = Math.asin(ahead.x)
  const x = Math.atan2(-ahead.y, ahead.z)
  return [x, y, 0]
}
