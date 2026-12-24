import { MathUtils, Vector3 } from 'three'
import type { Look, OutfitId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Pull, Slot } from './clay'
import {
  CUTS,
  HEAD,
  HAND_ROLL,
  bodyAt,
  lineOn,
  listed,
  pullAt,
  skull,
} from './shape'
import type { Surface } from './shape'
import { onHead } from './tops'

const { clamp, lerp } = MathUtils

type Side = 'L' | 'R'
type JointAt = (name: string) => Vector3

/** Half as thick as an arm is, at the shoulder and at the wrist. */
const ARM_RADII = [0.062, 0.05] as const
/** The same for the end of a long sleeve, which hangs loose around it. */
const SLEEVE_END_RADIUS = 0.07
/** Half as thick as a leg is, at the hip and at the ankle. */
const LEG_RADII = [0.115, 0.118] as const
/** How big a shoe is. */
const SHOE_SCALE = 1.3
/** Half as thick as a finger is, and how far fingers and thumb are spread. */
const FINGER_RADIUS = 0.028
const FAN = 0.38
const THUMB_OUT = 1

/** Head, arms, legs, shoes and whatever is on the head or around the neck. */
export function limbsOf(
  look: Pick<Look, 'person' | 'outfit' | 'hairstyle'>,
  jointAt: JointAt,
) {
  const clay = new Clay()
  skull(clay)
  onHead(clay, look)
  const { outfit } = look
  for (const side of ['L', 'R'] as const) {
    arm(clay, side, outfit, jointAt)
    hand(clay, side, jointAt)
    leg(clay, side, outfit, jointAt)
    shoe(clay, jointAt(`Bip01_${side}_Foot`), side)
  }
  if (outfit === 'scarf' || outfit === 'hoodie') ring(clay, outfit)
  return clay
}

/** From one joint to the next: 0 is the first of them, 1 the second and so on. */
const between =
  ([first, second, third]: ReadonlyArray<Vector3>) =>
  (share: number) =>
    share < 1
      ? first.clone().lerp(second, share)
      : second.clone().lerp(third, share - 1)

function arm(clay: Clay, side: Side, outfit: OutfitId, jointAt: JointAt) {
  const [upper, lower, wrist] = ['UpperArm', 'Forearm', 'Hand'].map(
    (part) => `Bip01_${side}_${part}`,
  )
  const at = between([upper, lower, wrist].map(jointAt))
  /** Around the elbow both bones pull. */
  const pull = (share: number): Pull => {
    const soft = clamp((share - 0.6) / 0.8, 0, 1)
    return [
      [upper, 1 - soft],
      [lower, soft],
    ]
  }
  /** `thick` goes from 0 to 1 along it. */
  const tube = (
    to: number,
    thick: (along: number) => number,
    slot: Slot,
    { from = 0, rounds = 10, striped = false } = {},
  ) =>
    clay.tube(
      Array.from({ length: rounds }, (_, i) => {
        const along = i / (rounds - 1)
        const share = lerp(from, to, along)
        return {
          at: listed(at(share)),
          w: thick(along),
          pull: pull(share),
          slot: striped && i % 4 > 1 ? ('stripe' as const) : slot,
        }
      }),
      slot,
      [[lower, 1]],
    )
  const [thin, thick] = ARM_RADII
  tube(2, (along) => lerp(thin, thick, along), 'skin')
  const { sleeves, big } = CUTS[outfit]
  if (big) {
    // Too wide and too long, so it gathers above the cuff.
    const puffs = outfit === 'puffer' ? 0.012 : 0
    tube(
      1.86,
      (along) =>
        lerp(thin + 0.022, SLEEVE_END_RADIUS + 0.05, along ** 0.7) -
        0.02 * Math.max(0, (along - 0.85) / 0.15) +
        puffs * Math.sin(along * 16),
      'top',
      { rounds: 14 },
    )
    tube(2.08, () => SLEEVE_END_RADIUS + 0.018, 'top', {
      from: 1.84,
      rounds: 4,
    })
  } else if (sleeves !== 'none') {
    const long = sleeves === 'long'
    const end = (long ? SLEEVE_END_RADIUS : thin) + 0.02
    tube(long ? 1.86 : 0.85, (along) => lerp(thin + 0.013, end, along), 'top', {
      striped: outfit === 'stripes',
    })
  }
}

/**
 * A palm with three short fingers and a thumb, spread enough to be told apart
 * from the other end of a room. Each finger hangs on bones of its own.
 */
function hand(clay: Clay, side: Side, jointAt: JointAt) {
  const bone = (part: string) => `Bip01_${side}_${part}`
  const from = jointAt(bone('Hand'))
  const way = from
    .clone()
    .sub(jointAt(bone('Forearm')))
    .normalize()
  // From the little finger to the thumb.
  const across = jointAt(bone('Finger1')).sub(jointAt(bone('Finger3')))
  across.addScaledVector(way, -across.dot(way)).normalize()
  const palm = way
    .clone()
    .cross(across)
    .multiplyScalar(side === 'L' ? 1 : -1)
  // Hands hang with their backs half to the front, not edge on.
  across
    .multiplyScalar(Math.cos(HAND_ROLL))
    .addScaledVector(palm, Math.sin(HAND_ROLL))
  const at = (far: number, aside = 0) =>
    from.clone().addScaledVector(way, far).addScaledVector(across, aside)
  const own: Pull = [[bone('Hand'), 1]]
  clay.tube(
    [
      { at: listed(at(-0.05)), w: ARM_RADII[1] * 0.7 },
      { at: listed(at(0.02)), w: 0.052, d: 0.062 },
      { at: listed(at(0.07)), w: 0.046, d: 0.072 },
    ],
    'skin',
    own,
  )
  const finger = (
    root: Vector3,
    turn: number,
    [long, thick]: readonly [number, number],
    [base, tip]: readonly [Pull, Pull],
  ) => {
    const along = way
      .clone()
      .multiplyScalar(Math.cos(turn))
      .addScaledVector(across, Math.sin(turn))
    const point = (share: number) =>
      listed(root.clone().addScaledVector(along, long * share))
    clay.tube(
      [
        { at: point(0), w: thick * 0.85, pull: own },
        { at: point(0.5), w: thick, pull: base },
        { at: point(1), w: thick * 0.96, pull: tip },
      ],
      'skin',
      base,
      14,
    )
  }
  for (const [name, aside, long] of [
    ['Finger1', 1, 0.082],
    ['Finger2', 0, 0.092],
    ['Finger3', -1, 0.078],
  ] as const)
    finger(
      at(0.062, aside * 0.042),
      aside * FAN,
      [long, FINGER_RADIUS],
      [[[bone(name), 1]], [[bone(`${name}1`), 1]]],
    )
  finger(at(0.005, 0.03), THUMB_OUT, [0.085, FINGER_RADIUS * 1.1], [own, own])
}

/** Where a leg comes out of the body, on its way to the knee. */
const LEG_STARTS_AT_SHARE = 0.35

function leg(clay: Clay, side: Side, outfit: OutfitId, jointAt: JointAt) {
  const [upper, lower, foot] = ['Thigh', 'Calf', 'Foot'].map(
    (part) => `Bip01_${side}_${part}`,
  )
  const at = between([upper, lower, foot].map(jointAt))
  const pull = (share: number): Pull => {
    const soft = clamp((share - 0.75) / 0.5, 0, 1)
    return [
      [upper, 1 - soft],
      [lower, soft],
    ]
  }
  const tube = (
    to: number,
    thick: (along: number) => number,
    slot: Slot,
    { from = LEG_STARTS_AT_SHARE, rounds = 12 } = {},
  ) =>
    clay.tube(
      Array.from({ length: rounds }, (_, i) => {
        const along = i / (rounds - 1)
        const share = lerp(from, to, along)
        const w = thick(along)
        return { at: listed(at(share)), w, d: w * 0.95, pull: pull(share) }
      }),
      slot,
      [[upper, 1]],
    )
  const [thick, thin] = LEG_RADII
  tube(1.98, (along) => lerp(thick, thin * 0.8, along), 'skin')
  const { legs } = CUTS[outfit]
  switch (legs) {
    case 'long':
      tube(1.86, (along) => lerp(thick, thin, along) + 0.014, 'bottom')
      break
    case 'short':
      tube(1.05, () => thick + 0.022, 'bottom')
      break
    case 'baggy':
      tube(1.28, (along) => thick + lerp(0.02, 0.055, along), 'bottom')
      // Socks that have slid down.
      tube(
        1.94,
        (along) => thin + 0.02 + 0.012 * Math.sin(along * 9),
        'stripe',
        {
          from: 1.62,
          rounds: 8,
        },
      )
      break
    case 'wide':
    case 'cargo': {
      const end = 1.92
      const wide = (along: number) =>
        lerp(thick + 0.03, thin + 0.068, along ** 1.2)
      tube(end, wide, 'bottom', { rounds: 14 })
      const cloth: Surface = (share, angle, out = 0) => {
        const w =
          wide(
            clamp(
              (share - LEG_STARTS_AT_SHARE) / (end - LEG_STARTS_AT_SHARE),
              0,
              1,
            ),
          ) + out
        const { x, y, z } = at(share)
        return new Vector3(
          x + Math.sin(angle) * w,
          y,
          z + Math.cos(angle) * w * 0.95,
        )
      }
      const outward = side === 'L' ? 1 : -1
      const line = (places: ReadonlyArray<readonly [number, number]>) =>
        lineOn(
          clay,
          cloth,
          places.map(([share, angle]) => [share, outward * angle] as const),
          pull,
        )
      // Creases above the shoe.
      line([
        [1.72, -0.7],
        [1.77, -0.2],
        [1.74, 0.3],
      ])
      line([
        [1.5, 0.1],
        [1.55, 0.5],
        [1.52, 0.9],
      ])
      if (legs === 'wide') break
      for (const [low, from, to] of [
        [1.3, 0.9, 1.9],
        [1.09, 0.85, 1.95],
      ])
        line([
          [1, from],
          [1, to],
          [low, to],
          [low, from],
          [1, from],
        ])
    }
  }
}

function shoe(clay: Clay, { x, z }: Vector3, side: Side) {
  const [foot, toes] = [`Bip01_${side}_Foot`, `Bip01_${side}_Toe0`]
  const front: Pull = [
    [foot, 0.45],
    [toes, 0.55],
  ]
  const round = (up: number, ahead: number, w: number, d: number) => ({
    at: [x, up * SHOE_SCALE, z + ahead * SHOE_SCALE] as const,
    w: w * SHOE_SCALE,
    d: d * SHOE_SCALE,
  })
  clay.tube(
    [
      round(0.07, -0.045, 0.082, 0.066),
      round(0.075, 0.015, 0.094, 0.072),
      { ...round(0.07, 0.09, 0.1, 0.066), pull: front },
      { ...round(0.062, 0.13, 0.088, 0.058), pull: front },
    ],
    'shoes',
    [[foot, 1]],
  )
}

/** A scarf around the neck, or the hood that lies on the back. */
function ring(clay: Clay, outfit: 'scarf' | 'hoodie') {
  const scarf = outfit === 'scarf'
  const y = HEAD.low
  const thick = scarf ? 0.055 : 0.036
  const rounds = 40
  clay.tube(
    // Once around from the back, and a little further to close it.
    Array.from({ length: rounds + 2 }, (_, i) => {
      const angle = (i / rounds) * Math.PI * 2 - Math.PI
      const back = scarf ? 0 : Math.max(0, -Math.cos(angle)) ** 2
      return {
        at: listed(bodyAt(y - back * 0.05, angle, 0.012 + back * 0.04)),
        w: thick + back * 0.05,
        slot: scarf && i % 8 > 4 ? ('stripe' as const) : ('top' as const),
      }
    }),
    'top',
    pullAt(y),
  )
  if (!scarf) return
  // Its end hangs down in front.
  clay.tube(
    [0.26, 0.18, 0.09, 0].map((low, i) => ({
      at: listed(bodyAt(y - low, 0.45, 0.035)),
      w: 0.062,
      d: 0.024,
      slot: i === 1 ? ('stripe' as const) : ('top' as const),
      pull: pullAt(y - low),
    })),
    'top',
    pullAt(y),
  )
}
