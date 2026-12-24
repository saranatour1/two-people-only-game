import { MathUtils, Vector3 } from 'three'
import type { Look, OutfitId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Pull, Slot } from './clay'

export const BODY_BOTTOM_Y = 0.34
export const HIPS = 0.58
const SHOULDERS = 0.9
export const EYE_HEIGHT = 1.235
export const TALLEST_WITH_HAT = 1.92

export const HEAD = {
  low: 0.94,
  top: 1.72,
  w: 0.44,
  d: 0.36,
  mid: 0.44,
}
const HEAD_SQUARENESS = { around: 3.2, up: 3.1, down: 3 }
const CHEEK_WIDENING = -0.03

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

export const ARM_LENGTH_SHARE = 0.66
export const LEG = (HIPS - 0.085) / (0.9 - 0.085)
const LEGS_APART = 0.14
export const FINGERS = { Finger1: 3.2, Finger2: 0.1, Finger3: -3 } as const
export const HAND_ROLL = 0.6
export const WRIST_TO_HAND_M = 0.06

type Cut = {
  sleeves: 'long' | 'short' | 'none'
  legs: 'long' | 'short' | 'none' | 'wide' | 'cargo' | 'baggy'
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

const corner = (square: number, angle: number) =>
  1 /
  (Math.abs(Math.sin(angle)) ** square + Math.abs(Math.cos(angle)) ** square) **
    (1 / square)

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
export const headWidth = (y: number) =>
  y <= HEAD.low || y >= HEAD.top ? 0 : HEAD.w * shareAt(y)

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

export const COAT_HEM_Y = 0.52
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

const widthAt = (outfit: OutfitId, y: number) =>
  between(
    CUTS[outfit].big && y > COAT_HEM_Y ? COAT_HALF_WIDTHS : BODY_HALF_WIDTHS,
    y,
  )

export function jointsOf({ outfit }: Pick<Look, 'outfit'>) {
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
export const NOD_SHARE: Pull = [
  ['Bip01_Head', 0.7],
  ['Bip01_Spine2', 0.3],
]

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

export function bodyOf() {
  const clay = new Clay()
  clay.turned(32, 48, (up, angle) => {
    const y = lerp(BODY_BOTTOM_Y, NECK, up)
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

const TUCKED_WHEN_SITTING = 0.13
export const LOWEST_WHEN_SITTING = HIPS - TUCKED_WHEN_SITTING
const SLOPE = TUCKED_WHEN_SITTING / (HIPS - BODY_BOTTOM_Y)

export const squeezed = (y: number) =>
  y >= HIPS ? y : HIPS - (HIPS - y) * SLOPE

export const unsqueezed = (y: number, share: number) =>
  y >= HIPS ? y : HIPS - (HIPS - y) / lerp(1, SLOPE, share)

export const spreadAt = (y: number) =>
  1 + 0.07 * MathUtils.clamp((HIPS + 0.1 - y) / 0.25, 0, 1)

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

export function skull(clay: Clay) {
  clay.turned(30, 56, (up, angle) => {
    const y = lerp(HEAD.low, HEAD.top, 0.5 - Math.cos(up * Math.PI) / 2)
    return { at: headAt(y, angle), u: 0, v: 0, pull: NOD_SHARE }
  })
}

export const FACE = { w: 0.86, h: 0.645, middle: EYE_HEIGHT - 0.02 }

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

const LINE_RADIUS = 0.0048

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
