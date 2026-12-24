import { Vector3 } from 'three'
import type { Look, OutfitId, PersonId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Pull } from './clay'

/**
 * Blobs are built around the skeleton in `src/assets/models/rig-*.glb`, in its size:
 * the figure as a whole is made smaller afterwards. All of it is in metres.
 */
export const BOTTOM = 0.36
const HIPS = 0.9
const SHOULDERS = 1.03
/** Between the eyes. */
export const EYES = 1.36
/** Where the clothes end below the face, and where the top meets the bottom. */
export const COLLAR = 1.12
export const WAIST = 0.8

/** The joints that a blob has somewhere else than the person they were made for. */
export function jointsOf({ person }: Pick<Look, 'person'>) {
  // Out of the side of the body, however wide it is.
  const shoulder = widthAt(SHAPES[person], SHOULDERS) + 0.012
  return [
    ['Bip01_Neck', [0, 1.2, 0]],
    ['Bip01_Head', [0, 1.26, 0]],
    ['Bip01_L_UpperArm', [shoulder, SHOULDERS, 0.02]],
    ['Bip01_R_UpperArm', [-shoulder, SHOULDERS, 0.02]],
    ['Bip01_L_Thigh', [0.13, HIPS, 0]],
    ['Bip01_R_Thigh', [-0.13, HIPS, 0]],
  ] as const satisfies ReadonlyArray<
    readonly [bone: string, at: readonly [number, number, number]]
  >
}
/** Arms are this much shorter than a person's. */
export const ARM = 0.74
/**
 * Three fingers, further apart than the bones of a person's four. How far each
 * is towards the thumb, seen from the wrist, in the centimetres of the bones.
 */
export const FINGERS = { Finger1: 3.2, Finger2: 0.1, Finger3: -3 } as const

type Shape = {
  top: number
  /** Half the width at the widest place, and how high up that is, from 0 to 1. */
  w: number
  belly: number
  /** How square the head is: 2 is an egg, more is a loaf. */
  head: number
  /** How flat it sits. */
  foot: number
}
export const GUM: Shape = {
  top: 1.66,
  w: 0.36,
  belly: 0.34,
  head: 2.5,
  foot: 2.8,
}
const SHAPES: Record<PersonId, Shape> = {
  sprout: GUM,
  drop: { top: 1.84, w: 0.39, belly: 0.3, head: 1.6, foot: 2.6 },
  flop: { top: 1.64, w: 0.34, belly: 0.42, head: 2.9, foot: 2.8 },
  honey: { top: 1.62, w: 0.395, belly: 0.36, head: 2.7, foot: 2.8 },
  imp: { top: 1.6, w: 0.36, belly: 0.55, head: 2.7, foot: 2.5 },
  moth: { top: 1.66, w: 0.345, belly: 0.58, head: 2.5, foot: 2.3 },
  toadstool: { top: 1.62, w: 0.325, belly: 0.32, head: 3, foot: 3 },
  cloud: { top: 1.62, w: 0.38, belly: 0.45, head: 2.6, foot: 2.8 },
  daisy: { top: 1.64, w: 0.33, belly: 0.36, head: 2.9, foot: 2.8 },
  dino: { top: 1.7, w: 0.375, belly: 0.3, head: 2.4, foot: 2.8 },
  swirl: { top: 1.58, w: 0.365, belly: 0.42, head: 2.8, foot: 2.6 },
  tuft: { top: 1.6, w: 0.39, belly: 0.48, head: 2.6, foot: 2.6 },
  pear: { top: 1.68, w: 0.42, belly: 0.24, head: 2, foot: 2.7 },
  star: { top: 1.64, w: 0.355, belly: 0.48, head: 2.6, foot: 2.6 },
  bow: { top: 1.64, w: 0.35, belly: 0.42, head: 2.7, foot: 2.8 },
  beanie: { top: 1.64, w: 0.36, belly: 0.4, head: 3.1, foot: 2.8 },
}
const THICK = 0.9

/** How thick clothes are, and how far a hem stands out. */
export const CLOTH = 0.012
/** Skirts and coats: how far they flare out below the waist. */
export const FLARE: Partial<Record<OutfitId, number>> = {
  dress: 0.075,
  raincoat: 0.055,
  cardigan: 0.05,
}

/** Half its width at a height, without clothes. */
export function widthAt(shape: Shape, y: number) {
  const middle = BOTTOM + (shape.top - BOTTOM) * shape.belly
  const [span, power] =
    y > middle
      ? [shape.top - middle, shape.head]
      : [middle - BOTTOM, shape.foot]
  const off = Math.min(1, Math.abs(y - middle) / span)
  return shape.w * (1 - off ** power) ** (1 / power)
}

/** The body bends softly: every height hangs on the two nearest joints. */
const SPINE = [
  ['Bip01_Pelvis', 0.92],
  ['Bip01_Spine1', 1.08],
  ['Bip01_Spine2', 1.17],
  ['Bip01_Head', 1.3],
] as const
export function pullAt(y: number): Pull {
  if (y <= SPINE[0][1]) return [[SPINE[0][0], 1]]
  for (let i = 1; i < SPINE.length; i++) {
    const [[below, from], [above, to]] = [SPINE[i - 1], SPINE[i]]
    if (y > to) continue
    const share = (y - from) / (to - from)
    const soft = share * share * (3 - 2 * share)
    if (above === 'Bip01_Head')
      return [
        [below, 1 - soft * HEAD[0][1]],
        [above, soft * HEAD[0][1]],
      ]
    return [
      [below, 1 - soft],
      [above, soft],
    ]
  }
  return HEAD
}

/** Only part of a nod arrives, or the chin would go into the collar. */
const HEAD: Pull = [
  ['Bip01_Head', 0.6],
  ['Bip01_Spine2', 0.4],
]
const ROWS = 44
export const AROUND = 48

/** Where a place on its skin is: how high up, and how far round to its left. */
const skinAt = (shape: Shape, y: number, angle: number, out = 0) => {
  const w = widthAt(shape, y) + out
  return new Vector3(Math.sin(angle) * w, y, Math.cos(angle) * w * THICK)
}

/** How far its clothes stand out at a height. */
function clothAt(outfit: OutfitId, y: number) {
  if (outfit === 'none' || outfit === 'scarf' || y >= COLLAR) return 0
  const low = Math.max(0, (WAIST + 0.1 - y) / (WAIST + 0.1 - BOTTOM))
  const hem = Math.min(1, (y - BOTTOM) / 0.03)
  return CLOTH + (FLARE[outfit] ?? 0) * low * Math.max(0.3, hem)
}

/** The blob itself. Its picture is wrapped around it: see draw.ts. */
export function bodyOf({ person, outfit }: Pick<Look, 'person' | 'outfit'>) {
  const shape = SHAPES[person]
  const clay = new Clay()
  const dressed = outfit !== 'none' && outfit !== 'scarf'
  // Close together at both ends, where it curves most.
  const heights = Array.from(
    { length: ROWS },
    (_, i) =>
      BOTTOM +
      (shape.top - BOTTOM) * (0.5 - Math.cos((i / (ROWS - 1)) * Math.PI) / 2),
  )
  // The collar is a step, and needs a row on each side of it.
  if (dressed) heights.push(COLLAR - 0.004, COLLAR + 0.004)
  heights.sort((one, other) => one - other)
  clay.turned(heights.length, AROUND, (up, angle) => {
    const y = heights[Math.round(up * (heights.length - 1))]
    return {
      at: skinAt(
        shape,
        y,
        angle,
        y > BOTTOM + 0.001 && y < shape.top - 0.001 ? clothAt(outfit, y) : 0,
      ),
      u: angle / (Math.PI * 2) + 0.5,
      v: (y - BOTTOM) / (TALLEST - BOTTOM),
      pull: pullAt(y),
    }
  })
  return clay
}
/** The picture covers this much, also of a blob that is not as tall. */
export const TALLEST = 1.88

/** What is left of it between the hips and the seat. */
const TUCKED = 0.13
/** The lowest place of a blob that sits. */
export const SEAT = HIPS - TUCKED

/** How far a blob is squeezed up from below when it sits or crouches. */
export function squeezed(y: number) {
  const seat = HIPS - TUCKED
  if (y >= HIPS) return y
  return seat + ((y - BOTTOM) / (HIPS - BOTTOM)) * (HIPS - seat)
}

/** The way back: which height ends up at `y` when it is squeezed by `share`. */
export function unsqueezed(y: number, share: number) {
  if (y >= HIPS) return y
  const slope =
    1 - share + (share * (HIPS - squeezed(BOTTOM))) / (HIPS - BOTTOM)
  return HIPS - (HIPS - y) / slope
}
/** A body that is squeezed gets wider below: this much, at a height. */
export const spreadAt = (y: number) =>
  1 + 0.07 * Math.max(0, Math.min(1, (1 - y) / 0.25))

/** How far its outside is from its middle at a height, to the side and ahead. */
export function outlineOf({ person, outfit }: Pick<Look, 'person' | 'outfit'>) {
  const shape = SHAPES[person]
  return (y: number, tucked: number) => {
    if (y <= BOTTOM || y >= shape.top) return { half: 0, deep: 0 }
    const wider = 1 + (spreadAt(y) - 1) * tucked
    const half = (widthAt(shape, y) + clothAt(outfit, y)) * wider
    return { half, deep: half * THICK }
  }
}

type Sleeves = 'long' | 'short' | 'none'
export const SLEEVES: Record<OutfitId, Sleeves> = {
  none: 'none',
  stripes: 'short',
  sweater: 'long',
  dungarees: 'short',
  hoodie: 'long',
  raincoat: 'long',
  shirt: 'long',
  dress: 'short',
  cardigan: 'long',
  vest: 'long',
  apron: 'short',
  scarf: 'none',
}
export const LEGS: Record<OutfitId, 'long' | 'short' | 'none'> = {
  none: 'none',
  stripes: 'short',
  sweater: 'long',
  dungarees: 'long',
  hoodie: 'long',
  raincoat: 'none',
  shirt: 'long',
  dress: 'none',
  cardigan: 'none',
  vest: 'long',
  apron: 'none',
  scarf: 'none',
}

/** Arms, legs, shoes and whatever is on its head or around its neck. */
export function limbsOf(
  { person, outfit }: Pick<Look, 'person' | 'outfit'>,
  jointAt: (name: string) => Vector3,
) {
  const clay = new Clay()
  for (const side of ['L', 'R'] as const) {
    arm(clay, side, SLEEVES[outfit], outfit, jointAt)
    leg(clay, side, LEGS[outfit], jointAt)
  }
  const shape = SHAPES[person]
  TOPS[person](clay, shape)
  if (outfit === 'scarf' || outfit === 'hoodie') ring(clay, shape, outfit)
  return clay
}

const list = (point: Vector3) => point.toArray() as [number, number, number]

/** From the wrist to the middle of the hand. */
export const PALM = 0.045

function arm(
  clay: Clay,
  side: 'L' | 'R',
  sleeves: Sleeves,
  outfit: OutfitId,
  jointAt: (name: string) => Vector3,
) {
  const [upper, lower, hand] = ['UpperArm', 'Forearm', 'Hand'].map(
    (part) => `Bip01_${side}_${part}`,
  )
  const [shoulder, elbow, wrist] = [upper, lower, hand].map(jointAt)
  const at = (share: number) =>
    share < 1
      ? shoulder.clone().lerp(elbow, share)
      : elbow.clone().lerp(wrist, share - 1)
  /** Around the elbow, both bones pull, and the hand takes the sleeve along. */
  const pull = (share: number): Pull => {
    const soft = Math.min(1, Math.max(0, (share - 0.72) / 0.56))
    const late = Math.min(1, Math.max(0, (share - 1.35) / 0.63))
    return [
      [upper, 1 - soft],
      [lower, soft * (1 - late)],
      [hand, soft * late],
    ]
  }
  const along = (from: number, to: number, thick: (at: number) => number) =>
    Array.from({ length: 9 }, (_, i) => {
      const share = from + ((to - from) * i) / 8
      return { at: list(at(share)), w: thick(share), pull: pull(share) }
    })
  clay.tube(
    along(0, 1.98, (share) => 0.05 - share * 0.004),
    'skin',
    [[lower, 1]],
  )
  if (sleeves !== 'none') {
    const end = sleeves === 'long' ? 1.8 : 0.8
    const rounds = along(0, end, (share) => 0.066 + share * 0.004)
    clay.tube(
      rounds.map((round, i) => ({
        ...round,
        slot: outfit === 'stripes' && i % 4 > 1 ? 'stripe' : 'top',
      })),
      'top',
      [[upper, 1]],
    )
  }
  const own: Pull = [[hand, 1]]
  const joints = (finger: string) =>
    ['', '1', '2'].map((part) => `Bip01_${side}_${finger}${part}`)
  const roots = Object.keys(FINGERS).map((finger) => jointAt(joints(finger)[0]))
  // The palm is a cushion between the wrist and the fingers.
  const knuckles = roots[1]
  const flat = roots[0].distanceTo(roots[2]) / 2
  clay.tube(
    [
      { at: list(wrist.clone().lerp(knuckles, 0.02)), w: 0.042, d: 0.034 },
      { at: list(wrist.clone().lerp(knuckles, 0.5)), w: 0.052, d: 0.033 },
      { at: list(knuckles), w: flat + 0.017, d: 0.026 },
    ].map(({ at, w, d }) => ({ at, w: d, d: w })),
    'skin',
    own,
  )
  for (const [finger, thick, tip] of [
    ['Finger1', 0.0205, 0.02],
    ['Finger2', 0.021, 0.024],
    ['Finger3', 0.0195, 0.016],
    ['Finger0', 0.0215, 0.016],
  ] as const) {
    const names = joints(finger)
    const [first, second, third] = names.map(jointAt)
    const end = third
      .clone()
      .addScaledVector(third.clone().sub(second).normalize(), tip)
    const start = first.clone().lerp(second, finger === 'Finger0' ? 0 : -0.35)
    const both = (one: number, share: number): Pull => [
      [names[one], share],
      [names[one + 1], 1 - share],
    ]
    clay.tube(
      [
        { at: list(start), w: thick * 1.04, pull: [[names[0], 1]] as Pull },
        { at: list(first.clone().lerp(second, 0.5)), w: thick },
        { at: list(second), w: thick, pull: both(0, 0.5) },
        { at: list(third), w: thick * 0.97, pull: both(1, 0.5) },
        { at: list(end), w: thick * 0.9, pull: [[names[2], 1]] as Pull },
      ],
      'skin',
      [[names[0], 1]],
    )
  }
}

function leg(
  clay: Clay,
  side: 'L' | 'R',
  length: 'long' | 'short' | 'none',
  jointAt: (name: string) => Vector3,
) {
  const [upper, lower, foot, toes] = ['Thigh', 'Calf', 'Foot', 'Toe0'].map(
    (part) => `Bip01_${side}_${part}`,
  )
  const [hip, knee, ankle] = [upper, lower, foot].map(jointAt)
  const at = (share: number) =>
    share < 1
      ? hip.clone().lerp(knee, share)
      : knee.clone().lerp(ankle, share - 1)
  const pull = (share: number): Pull => {
    const soft = Math.min(1, Math.max(0, (share - 0.75) / 0.5))
    return [
      [upper, 1 - soft],
      [lower, soft],
    ]
  }
  const along = (from: number, to: number, thick: (at: number) => number) =>
    Array.from({ length: 10 }, (_, i) => {
      const share = from + ((to - from) * i) / 9
      return { at: list(at(share)), w: thick(share), pull: pull(share) }
    })
  clay.tube(
    along(0.1, 1.95, () => 0.068),
    'skin',
    [[upper, 1]],
  )
  if (length !== 'none')
    clay.tube(
      along(
        0.1,
        length === 'long' ? 1.72 : 1.12,
        (share) => 0.088 + share * 0.006,
      ),
      'bottom',
      [[upper, 1]],
    )
  const { x, z } = ankle
  const step: Pull = [[foot, 1]]
  const front: Pull = [
    [foot, 0.45],
    [toes, 0.55],
  ]
  // A round shoe, on a flat sole.
  clay.tube(
    [
      { at: [x, 0.075, z - 0.045], w: 0.082, d: 0.07 },
      { at: [x, 0.08, z + 0.02], w: 0.094, d: 0.076 },
      { at: [x, 0.074, z + 0.1], w: 0.102, d: 0.07, pull: front },
      { at: [x, 0.066, z + 0.155], w: 0.09, d: 0.062, pull: front },
    ],
    'shoes',
    step,
  )
}

/** A scarf around the neck, or the hood that lies on the back. */
function ring(clay: Clay, shape: Shape, outfit: 'scarf' | 'hoodie') {
  const y = COLLAR - 0.015
  const pull = pullAt(y)
  const thick = outfit === 'scarf' ? 0.05 : 0.034
  const rounds = 48
  clay.tube(
    // Once around from the back, and a little further to close it.
    Array.from({ length: rounds + 2 }, (_, i) => {
      const angle = (i / rounds) * Math.PI * 2 - Math.PI
      const back = outfit === 'hoodie' ? Math.max(0, -Math.cos(angle)) ** 2 : 0
      return {
        at: list(skinAt(shape, y - back * 0.05, angle, 0.012 + back * 0.03)),
        w: thick + back * 0.05,
        slot: outfit === 'scarf' && i % 8 > 4 ? 'stripe' : 'top',
      } as const
    }),
    'top',
    pull,
  )
  if (outfit !== 'scarf') return
  // Its end hangs down in front.
  const down = [0, 0.09, 0.18, 0.26].map((low, i) => ({
    at: list(skinAt(shape, y - low, 0.45, 0.035)),
    w: 0.058,
    d: 0.022,
    slot: i === 2 ? ('stripe' as const) : ('top' as const),
    pull: pullAt(y - low),
  }))
  clay.tube(down.reverse(), 'top', pull)
}

type Top = (clay: Clay, shape: Shape) => void
/** On top of the head, `side` to its left and `ahead` to the front. */
const onTop = (shape: Shape, side = 0, ahead = 0, sunk = 0.01) => {
  let y = shape.top
  const out = Math.hypot(side, ahead / THICK)
  while (y > EYES && widthAt(shape, y) < out) y -= 0.004
  return [side, y - sunk, ahead] as [number, number, number]
}

const TOPS: Record<PersonId, Top> = {
  sprout(clay, shape) {
    const [x, y, z] = onTop(shape, 0, 0, 0.02)
    clay.tube(
      [
        { at: [x, y, z], w: 0.016 },
        { at: [x + 0.004, y + 0.07, z], w: 0.013 },
        { at: [x, y + 0.11, z], w: 0.013 },
      ],
      'hair',
      HEAD,
    )
    clay.ball(
      [0.085, y + 0.15, 0],
      [0.095, 0.022, 0.05],
      'hair',
      HEAD,
      [0, 0, 0.5],
    )
    clay.ball(
      [-0.07, y + 0.135, 0.01],
      [0.078, 0.02, 0.043],
      'hair',
      HEAD,
      [0, 0, -0.4],
    )
  },
  drop(clay, shape) {
    const y = shape.top
    clay.tube(
      [
        { at: [0, y - 0.06, 0], w: 0.075 },
        { at: [0.005, y - 0.01, -0.005], w: 0.052 },
        { at: [0.03, y + 0.035, -0.01], w: 0.034 },
        { at: [0.07, y + 0.05, -0.01], w: 0.02 },
      ],
      'skin',
      HEAD,
    )
  },
  flop(clay, shape) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(shape, side * 0.13, -0.01, 0.03)
      clay.tube(
        [
          { at: [x, y, z], w: 0.04, d: 0.032 },
          { at: [x + side * 0.05, y + 0.12, z], w: 0.055, d: 0.032 },
          { at: [x + side * 0.12, y + 0.15, z], w: 0.06, d: 0.032 },
          { at: [x + side * 0.185, y + 0.07, z + 0.01], w: 0.064, d: 0.032 },
          { at: [x + side * 0.2, y - 0.05, z + 0.02], w: 0.056, d: 0.03 },
        ],
        'hair',
        HEAD,
      )
    }
  },
  honey(clay, shape) {
    for (const side of [1, -1]) {
      const [x, y] = onTop(shape, side * 0.18, 0, 0)
      clay.ball([x, y + 0.02, 0], [0.078, 0.078, 0.045], 'hair', HEAD)
      clay.ball([x, y + 0.02, 0.03], [0.046, 0.046, 0.026], 'accent', HEAD)
    }
  },
  imp(clay, shape) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(shape, side * 0.14, 0.03, 0.02)
      clay.tube(
        [
          { at: [x, y, z], w: 0.042 },
          { at: [x + side * 0.02, y + 0.055, z], w: 0.03 },
          { at: [x + side * 0.015, y + 0.1, z], w: 0.014 },
        ],
        'hair',
        HEAD,
      )
    }
  },
  moth(clay, shape) {
    for (const side of [1, -1]) {
      const [x, y, z] = onTop(shape, side * 0.07, 0.04, 0.02)
      clay.tube(
        [
          { at: [x, y, z], w: 0.012 },
          { at: [x + side * 0.03, y + 0.1, z], w: 0.011 },
          { at: [x + side * 0.09, y + 0.17, z + 0.02], w: 0.011 },
        ],
        'hair',
        HEAD,
      )
      clay.ball(
        [x + side * 0.1, y + 0.185, z + 0.025],
        [0.036, 0.036, 0.036],
        'hair',
        HEAD,
      )
    }
  },
  toadstool(clay, shape) {
    const y = shape.top - 0.07
    const dome = (up: number) => Math.sqrt(Math.max(0, 1 - up ** 2))
    clay.tube(
      [0, 0.12, 0.35, 0.6, 0.8, 0.94].map((up) => ({
        at: [0, y + up * 0.27, -0.01] as const,
        w: 0.37 * dome(up),
        d: 0.35 * dome(up),
      })),
      'hair',
      HEAD,
    )
    for (const [angle, up, size] of [
      [0.35, 0.4, 0.06],
      [-0.6, 0.55, 0.05],
      [1.5, 0.45, 0.055],
      [-1.7, 0.35, 0.06],
      [2.7, 0.5, 0.065],
      [-0.1, 0.86, 0.045],
    ]) {
      const out = 0.37 * dome(up)
      const tilt = Math.atan2(up * 0.27 * 1.9, out)
      clay.ball(
        [
          Math.sin(angle) * out,
          y + up * 0.27,
          Math.cos(angle) * out * 0.95 - 0.01,
        ],
        [size, size, 0.014],
        'accent',
        HEAD,
        // Flat on the cap: first up, then around.
        yawed(-tilt, angle),
      )
    }
  },
  cloud(clay, shape) {
    const y = shape.top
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
      clay.ball([x, y + up, z], [size, size * 0.85, size], 'hair', HEAD)
  },
  daisy(clay, shape) {
    const [, y] = onTop(shape)
    clay.tube(
      [
        { at: [0, y - 0.01, 0], w: 0.014 },
        { at: [0.01, y + 0.06, 0], w: 0.013 },
        { at: [0.02, y + 0.1, 0.02], w: 0.013 },
      ],
      'skin',
      HEAD,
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
        HEAD,
        [0, 0, -angle],
      )
    }
    clay.ball(
      [...middle.slice(0, 2), middle[2] + 0.012] as [number, number, number],
      [0.038, 0.038, 0.022],
      'accent',
      HEAD,
    )
  },
  dino(clay, shape) {
    for (const [y, size] of [
      [shape.top + 0.01, 0.075],
      [shape.top - 0.13, 0.09],
      [shape.top - 0.31, 0.09],
    ]) {
      const out = y > shape.top ? 0 : widthAt(shape, y) * THICK
      const [up, back] = y > shape.top ? [1, 0.1] : [0.55, 0.85]
      const at = (far: number) =>
        [0, y + up * far, -out - back * far] as [number, number, number]
      clay.tube(
        [
          { at: at(-0.03), w: 0.028, d: size },
          { at: at(size * 0.5), w: 0.022, d: size * 0.62 },
          { at: at(size), w: 0.012, d: size * 0.2 },
        ],
        'hair',
        HEAD,
      )
    }
  },
  swirl(clay, shape) {
    const y = shape.top - 0.05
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
      HEAD,
    )
  },
  tuft(clay, shape) {
    const [, y] = onTop(shape)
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
        HEAD,
      )
  },
  pear(clay, shape) {
    const [, y] = onTop(shape)
    clay.tube(
      [
        { at: [0, y - 0.02, 0], w: 0.022 },
        { at: [0.012, y + 0.06, 0], w: 0.018 },
        { at: [0.035, y + 0.11, 0], w: 0.022 },
      ],
      'accent',
      HEAD,
    )
    clay.ball(
      [-0.075, y + 0.06, 0],
      [0.085, 0.02, 0.045],
      'hair',
      HEAD,
      [0, 0, -0.35],
    )
  },
  star(clay, shape) {
    const [, y] = onTop(shape)
    clay.tube(
      [
        { at: [0, y - 0.01, 0], w: 0.011 },
        { at: [0.015, y + 0.08, 0], w: 0.01 },
        { at: [0, y + 0.13, 0], w: 0.01 },
      ],
      'skin',
      HEAD,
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
        HEAD,
      )
    }
  },
  bow(clay, shape) {
    const [x, y, z] = onTop(shape, 0.12, 0.07, -0.02)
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
        HEAD,
      )
    clay.ball([x, y, z + 0.008], [0.03, 0.033, 0.03], 'accent', HEAD)
  },
  beanie(clay, shape) {
    const y = shape.top - 0.13
    const wide = widthAt(shape, y)
    clay.tube(
      [0, 0.3, 0.55, 0.78, 0.92].map((up) => ({
        at: [0, y + 0.03 + up * 0.26, 0] as const,
        w: (wide + 0.025) * Math.sqrt(1 - up ** 2.4),
        d: (wide + 0.03) * THICK * Math.sqrt(1 - up ** 2.4),
      })),
      'hair',
      HEAD,
    )
    clay.tube(
      [0, 0.045].map((up) => ({
        at: [0, y + up, 0] as const,
        w: wide + 0.035,
        d: (wide + 0.04) * THICK,
      })),
      'accent',
      HEAD,
    )
    clay.ball([0, y + 0.33, 0], [0.062, 0.062, 0.062], 'accent', HEAD)
  },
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

/** The part of the front that the face is drawn on, in metres. */
export const FACE = { w: 0.58, h: 0.5, middle: EYES - 0.01 }

/** A thin mask over the front, for a face that can change. */
export function faceOf({ person }: Pick<Look, 'person'>) {
  const shape = SHAPES[person]
  const clay = new Clay()
  const [rows, around] = [20, 24]
  clay.turned(rows, around, (up, angle) => {
    const y = FACE.middle + (up - 0.5) * FACE.h
    const at = skinAt(shape, y, angle * 0.35, 0.004)
    return {
      at,
      u: at.x / FACE.w + 0.5,
      v: up,
      pull: pullAt(y),
    }
  })
  return clay
}
