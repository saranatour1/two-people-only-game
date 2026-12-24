import { MathUtils, Vector3 } from 'three'
import type { Look, OutfitId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Pull, Slot } from './clay'

/**
 * People are built around the skeleton in `src/assets/models/rig-*.glb`, in its
 * size: the figure as a whole is made smaller afterwards. All of it is in metres.
 */
export const BODY_BOTTOM_Y = 0.34
export const HIPS = 0.58
const SHOULDERS = 0.9
/** Between the eyes. */
export const EYE_HEIGHT = 1.235
/** The highest anybody is, with whatever they have on their head. */
export const TALLEST_WITH_HAT = 1.92

/** A block with round corners. */
export const HEAD = {
  low: 0.94,
  top: 1.72,
  /** Half its width and half its depth at the widest place. */
  w: 0.44,
  d: 0.36,
  /** How high up that is, from 0 to 1. */
  mid: 0.44,
}
/** How square it is: 2 is an egg, more is a block. From above, and at both ends. */
const HEAD_SQUARENESS = { around: 3.2, up: 3.1, down: 3 }
/** Cheeks are a little wider than the top. */
const CHEEK_WIDENING = -0.03

/** Half the width of the body, by height. */
const BODY_HALF_WIDTHS = [
  [0.34, 0.25],
  [0.45, 0.28],
  [0.7, 0.27],
  [0.92, 0.23],
  [1.04, 0.17],
] as const
const NECK = BODY_HALF_WIDTHS.at(-1)![0]
const [BODY_DEEP, COAT_DEEP] = [0.78, 0.82]
const BODY_SQUARE = 2.5

/** Arms are this much shorter than a person's, and legs. */
export const ARM_LENGTH_SHARE = 0.66
export const LEG = (HIPS - 0.085) / (0.9 - 0.085)
const LEGS_APART = 0.14
/**
 * The bones of three fingers, and how far each is towards the thumb, seen from
 * the wrist, in the centimetres of the bones.
 */
export const FINGERS = { Finger1: 3.2, Finger2: 0.1, Finger3: -3 } as const
/**
 * How far a hand is turned on its bone, in radians, so that hanging arms show
 * the back of it to the front and not its edge.
 */
export const HAND_ROLL = 0.6
/** From the wrist to the middle of the hand. */
export const WRIST_TO_HAND_M = 0.06

type Cut = {
  sleeves: 'long' | 'short' | 'none'
  legs: 'long' | 'short' | 'none' | 'wide' | 'cargo' | 'baggy'
  /** Hangs over the pants, far too wide. */
  big?: true
}
export const CUTS: Record<OutfitId, Cut> = {
  none: { sleeves: 'none', legs: 'none' },
  stripes: { sleeves: 'short', legs: 'short' },
  sweater: { sleeves: 'long', legs: 'long' },
  dungarees: { sleeves: 'short', legs: 'long' },
  hoodie: { sleeves: 'long', legs: 'long' },
  raincoat: { sleeves: 'long', legs: 'none' },
  shirt: { sleeves: 'long', legs: 'long' },
  dress: { sleeves: 'short', legs: 'none' },
  cardigan: { sleeves: 'long', legs: 'none' },
  vest: { sleeves: 'long', legs: 'long' },
  apron: { sleeves: 'short', legs: 'none' },
  scarf: { sleeves: 'none', legs: 'none' },
  jumper: { sleeves: 'long', legs: 'wide', big: true },
  rollneck: { sleeves: 'long', legs: 'wide', big: true },
  zip: { sleeves: 'long', legs: 'cargo', big: true },
  puffer: { sleeves: 'long', legs: 'cargo', big: true },
  cosy: { sleeves: 'long', legs: 'baggy', big: true },
}

const { lerp, smoothstep } = MathUtils
/** Goes softly from one height in a list to the next. */
function between(
  list: ReadonlyArray<readonly [at: number, value: number]>,
  at: number,
) {
  if (at <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) {
    const [[a, x], [b, y]] = [list[i - 1], list[i]]
    if (at <= b) return lerp(x, y, smoothstep(at, a, b))
  }
  return list.at(-1)![1]
}

/** How much further out something square is than something round. */
const corner = (square: number, angle: number) =>
  1 /
  (Math.abs(Math.sin(angle)) ** square + Math.abs(Math.cos(angle)) ** square) **
    (1 / square)

/** How much of its width the head has at a height. */
function shareAt(y: number) {
  const { low, top, mid } = HEAD
  const middle = low + (top - low) * mid
  const [span, power] =
    y > middle
      ? [top - middle, HEAD_SQUARENESS.up]
      : [middle - low, HEAD_SQUARENESS.down]
  const off = Math.min(1, Math.abs(y - middle) / span)
  const lean = 1 + (CHEEK_WIDENING * 2 * (y - middle)) / (top - low)
  return (1 - off ** power) ** (1 / power) * lean
}
/** Half the width of the head at a height. */
export const headWidth = (y: number) =>
  y <= HEAD.low || y >= HEAD.top ? 0 : HEAD.w * shareAt(y)

/** A place on something, by height and by how far round to its left. */
export type Surface = (y: number, angle: number, out?: number) => Vector3
export const headAt: Surface = (y, angle, out = 0) => {
  const share = shareAt(MathUtils.clamp(y, HEAD.low, HEAD.top))
  const r = corner(HEAD_SQUARENESS.around, angle)
  return new Vector3(
    Math.sin(angle) * r * (HEAD.w * share + out),
    y,
    Math.cos(angle) * r * (HEAD.d * share + out),
  )
}

/** Where a big top ends. */
export const COAT_HEM_Y = 0.52
/** Half the width of a big top, by height. */
const COAT_HALF_WIDTHS = [
  [0.5, 0.33],
  [0.545, 0.37],
  [0.68, 0.385],
  [0.84, 0.32],
  [0.98, 0.22],
  [1.04, 0.17],
] as const
export const coatAt: Surface = (y, angle, out = 0) => {
  const w = between(COAT_HALF_WIDTHS, y) + out
  const r = corner(BODY_SQUARE, angle)
  return new Vector3(
    Math.sin(angle) * r * w,
    y,
    Math.cos(angle) * r * w * COAT_DEEP,
  )
}
export const bodyAt: Surface = (y, angle, out = 0) => {
  const w = between(BODY_HALF_WIDTHS, y) + out
  const r = corner(BODY_SQUARE, angle)
  return new Vector3(
    Math.sin(angle) * r * w,
    y,
    Math.cos(angle) * r * w * BODY_DEEP,
  )
}

/** Half the width of whatever is on the body at a height. */
const widthAt = (outfit: OutfitId, y: number) =>
  between(
    CUTS[outfit].big && y > COAT_HEM_Y ? COAT_HALF_WIDTHS : BODY_HALF_WIDTHS,
    y,
  )

/** The joints that they have somewhere else than the person they were made for. */
export function jointsOf({ outfit }: Pick<Look, 'outfit'>) {
  // Out of the side of the body, whatever they wear.
  const shoulder = widthAt(outfit, SHOULDERS) - 0.01
  return [
    ['Bip01_Neck', [0, HEAD.low + 0.02, 0]],
    ['Bip01_Head', [0, HEAD.low + 0.08, 0]],
    ['Bip01_L_UpperArm', [shoulder, SHOULDERS, 0.02]],
    ['Bip01_R_UpperArm', [-shoulder, SHOULDERS, 0.02]],
    ['Bip01_L_Thigh', [LEGS_APART, HIPS, 0]],
    ['Bip01_R_Thigh', [-LEGS_APART, HIPS, 0]],
  ] as const satisfies ReadonlyArray<
    readonly [bone: string, at: readonly [number, number, number]]
  >
}

/** The body bends softly: every height hangs on the two nearest joints. */
const SPINE = [
  ['Bip01_Pelvis', HEAD.low - 0.16],
  ['Bip01_Spine1', HEAD.low - 0.02],
  ['Bip01_Spine2', HEAD.low + 0.06],
] as const
export function pullAt(y: number): Pull {
  if (y <= SPINE[0][1]) return [[SPINE[0][0], 1]]
  for (let i = 1; i < SPINE.length; i++) {
    const [[below, from], [above, to]] = [SPINE[i - 1], SPINE[i]]
    if (y > to) continue
    const soft = smoothstep(y, from, to)
    return [
      [below, 1 - soft],
      [above, soft],
    ]
  }
  return [['Bip01_Spine2', 1]]
}
/** Only part of a nod arrives, or the chin would go into the collar. */
export const NOD_SHARE: Pull = [
  ['Bip01_Head', 0.7],
  ['Bip01_Spine2', 0.3],
]

/**
 * How high a place on the body is on the picture of the clothes, from 0 to 1.
 * The waist and the collar are at the same place on every picture: see draw.ts.
 */
export const PICTURE = { low: 0.36, waist: 0.8, collar: 1.12, high: 1.88 }
const WAIST = BODY_BOTTOM_Y + (HEAD.low - BODY_BOTTOM_Y) / 2
function onPicture(y: number) {
  const { low, waist, collar, high } = PICTURE
  const at =
    y < WAIST
      ? MathUtils.mapLinear(y, BODY_BOTTOM_Y, WAIST, low, waist)
      : MathUtils.mapLinear(y, WAIST, HEAD.low + 0.03, waist, collar)
  return (at - low) / (high - low)
}

/** The body, with the picture of its clothes wrapped around it. */
export function bodyOf() {
  const clay = new Clay()
  clay.turned(32, 48, (up, angle) => {
    const y = lerp(BODY_BOTTOM_Y, NECK, up)
    // Round at the bottom.
    const edge = Math.min(1, (y - BODY_BOTTOM_Y) / 0.07)
    const round = Math.sqrt(1 - (1 - edge) ** 2 * 0.98)
    const at = bodyAt(y, angle)
    return {
      at: at.setX(at.x * round).setZ(at.z * round),
      u: angle / (Math.PI * 2) + 0.5,
      v: onPicture(y),
      pull: pullAt(y),
    }
  })
  return clay
}

/** What is left of it between the hips and the seat. */
const TUCKED_WHEN_SITTING = 0.13
/** The lowest place of somebody who sits. */
export const LOWEST_WHEN_SITTING = HIPS - TUCKED_WHEN_SITTING
const SLOPE = TUCKED_WHEN_SITTING / (HIPS - BODY_BOTTOM_Y)

/** How far a body is squeezed up from below when it sits or crouches. */
export const squeezed = (y: number) =>
  y >= HIPS ? y : HIPS - (HIPS - y) * SLOPE

/** The way back: which height ends up at `y` when it is squeezed by `share`. */
export const unsqueezed = (y: number, share: number) =>
  y >= HIPS ? y : HIPS - (HIPS - y) / lerp(1, SLOPE, share)

/** A body that is squeezed gets wider below: this much, at a height. */
export const spreadAt = (y: number) =>
  1 + 0.07 * MathUtils.clamp((HIPS + 0.1 - y) / 0.25, 0, 1)

/** How far its outside is from its middle at a height, to the side and ahead. */
export function outlineOf({ outfit }: Pick<Look, 'outfit'>) {
  return (y: number, tucked: number) => {
    if (y <= BODY_BOTTOM_Y || y >= HEAD.top) return { half: 0, deep: 0 }
    if (y > HEAD.low + 0.08)
      return { half: headWidth(y), deep: HEAD.d * shareAt(y) }
    const wider = 1 + (spreadAt(y) - 1) * tucked
    const half = widthAt(outfit, y) * wider
    const thick = CUTS[outfit].big ? COAT_DEEP : BODY_DEEP
    return { half, deep: half * thick }
  }
}

/** The head on its own. */
export function skull(clay: Clay) {
  clay.turned(30, 56, (up, angle) => {
    const y = lerp(HEAD.low, HEAD.top, 0.5 - Math.cos(up * Math.PI) / 2)
    return { at: headAt(y, angle), u: 0, v: 0, pull: NOD_SHARE }
  })
}

/** The part of the front that the face is drawn on. */
export const FACE = { w: 0.86, h: 0.645, middle: EYE_HEIGHT - 0.02 }

/** A thin mask over the front, for a face that can change. */
export function faceOf() {
  const clay = new Clay()
  clay.turned(22, 40, (up, angle) => {
    const y = MathUtils.clamp(
      FACE.middle + (up - 0.5) * FACE.h,
      HEAD.low + 0.012,
      HEAD.top - 0.01,
    )
    const at = headAt(y, angle * 0.38, 0.004)
    return {
      at,
      u: at.x / FACE.w + 0.5,
      v: (y - FACE.middle) / FACE.h + 0.5,
      pull: NOD_SHARE,
    }
  })
  return clay
}

export const listed = (point: Vector3) =>
  point.toArray() as [number, number, number]

/** Half as thick as a line that is drawn on something. */
const LINE_RADIUS = 0.0048

/** A line along a surface, softly from one place to the next. */
export function lineOn(
  clay: Clay,
  surface: Surface,
  places: ReadonlyArray<readonly [y: number, angle: number]>,
  pull: (y: number) => Pull,
  slot: Slot = 'ink',
  w = LINE_RADIUS,
) {
  const steps = 4
  const rounds = Array.from(
    { length: (places.length - 1) * steps + 1 },
    (_, i) => {
      const index = Math.min(places.length - 2, Math.floor(i / steps))
      const share = i / steps - index
      const [[y1, a1], [y2, a2]] = [places[index], places[index + 1]]
      const y = lerp(y1, y2, share)
      return {
        at: listed(surface(y, lerp(a1, a2, share), 0.003)),
        w,
        pull: pull(y),
      }
    },
  )
  clay.tube(rounds, slot, pull(places[0][0]), 6)
}
