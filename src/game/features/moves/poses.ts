import {
  Euler,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three'
import type { Object3D } from 'three'
import { HAND_ROLL } from '../../world/blob/shape'
import { spoonHand } from '../kitchen/spoon'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type Offset = readonly [side: number, up: number, front: number]
type Pose = {
  arm: 'L' | 'R' | 'both'
  elbow: Offset
  hand: Offset
  atHead?: true
  atFoot?: true
  grip?: { fingers: Offset; palm: Offset }
  nod?: number
  points?: true
  fist?: true
  phone?: true
  far?: true
  strokes?: true
  works?: 'stirs' | 'scrubs' | 'eats' | 'pumps'
  leg?: { knee: Offset; foot: Offset }
}

const HOLD = {
  elbow: [0.18, 0.1, 0.04],
  hand: [0.12, 0.11, 0.22],
  grip: { fingers: [0.1, -0.3, 1], palm: [0, -1, -0.3] },
  nod: 0.2,
  far: true,
} satisfies Omit<Pose, 'arm'>

const STROKE = {
  arm: 'both',
  elbow: [0.12, 0.02, 0.12],
  grip: { fingers: [-0.55, -0.2, 0.8], palm: [0, -1, -0.2] },
  nod: 0.3,
  far: true,
  strokes: true,
} satisfies Omit<Pose, 'hand'>

const POSES = {
  text: {
    arm: 'R',
    elbow: [0.06, -0.26, 0.06],
    hand: [-0.13, -0.05, 0.38],
    grip: { fingers: [-1, 0.1, 0.25], palm: [0, 0.75, -0.65] },
    nod: 0.42,
    far: true,
    phone: true,
  },
  phone: {
    arm: 'R',
    elbow: [0.3, -0.12, 0.12],
    hand: [0.37, 0.1, 0.02],
    atHead: true,
    grip: { fingers: [-0.1, 0.8, 0.5], palm: [-1, 0, -0.15] },
    nod: 0.05,
    far: true,
    phone: true,
  },
  point: {
    arm: 'R',
    elbow: [0.02, -0.02, 0.3],
    hand: [-0.03, 0, 0.56],
    grip: { fingers: [-0.03, 0, 1], palm: [-0.4, -1, 0] },
    points: true,
  },
  reach: {
    arm: 'R',
    elbow: [0.06, -0.16, 0.14],
    hand: [-0.04, -0.1, 0.32],
    nod: 0.2,
  },
  stir: {
    arm: 'R',
    elbow: [0.2, -0.06, 0.16],
    hand: [-0.16, 0.1, 0.46],
    grip: { fingers: [-0.5, -0.1, 0.85], palm: [-0.85, 0, -0.5] },
    nod: 0.35,
    far: true,
    fist: true,
    works: 'stirs',
  },
  scrub: {
    arm: 'R',
    elbow: [0.2, -0.06, 0.16],
    hand: [-0.16, 0.16, 0.46],
    nod: 0.3,
    far: true,
    works: 'scrubs',
  },
  eat: {
    arm: 'R',
    elbow: [0.2, 0.1, 0.16],
    hand: [-0.2, 0.06, 0.37],
    nod: 0.15,
    far: true,
    works: 'eats',
  },
  shoot: {
    arm: 'R',
    elbow: [0.14, -0.2, 0.12],
    hand: [-0.02, -0.12, 0.4],
    nod: 0.12,
    works: 'pumps',
  },
  lap: { ...STROKE, hand: [-0.15, 0.03, 0.32] },
  lapHigh: { ...STROKE, hand: [-0.15, 0.1, 0.35] },
  lapLow: { ...STROKE, hand: [-0.15, -0.02, 0.33] },
  ache: {
    arm: 'both',
    elbow: [0.16, -0.2, 0.06],
    hand: [-0.13, -0.27, 0.27],
    grip: { fingers: [-1, -0.15, 0.1], palm: [0, 0, -1] },
    nod: 0.3,
    far: true,
  },
  droop: {
    arm: 'both',
    elbow: [0.05, -0.22, 0.07],
    hand: [0.02, -0.42, 0.18],
    nod: 0.42,
  },
  fallen: {
    arm: 'both',
    elbow: [0.06, -0.1, 0.18],
    hand: [-0.04, 0.02, 0.38],
    nod: 0.25,
  },
  holdLeft: { arm: 'L', ...HOLD },
  holdRight: { arm: 'R', ...HOLD },
  push: {
    arm: 'both',
    elbow: [0.18, -0.2, 0.14],
    hand: [0, -0.08, 0.4],
    grip: { fingers: [0, 0.8, 0.6], palm: [0, -0.4, 0.9] },
    nod: 0.25,
  },
  sleepwalk: {
    arm: 'both',
    elbow: [0.02, 0.14, 0.24],
    hand: [-0.04, 0.08, 0.5],
    grip: { fingers: [0, -0.45, 0.9], palm: [0, -0.9, -0.45] },
    nod: 0.12,
    far: true,
  },
  wheel: {
    arm: 'both',
    elbow: [0.14, -0.22, 0.12],
    hand: [-0.02, -0.1, 0.36],
    grip: { fingers: [-0.35, 0.75, 0.55], palm: [-0.5, -0.3, 0.8] },
  },
  bar: {
    arm: 'both',
    elbow: [0.14, -0.22, 0.12],
    hand: [-0.02, -0.28, 0.34],
    grip: { fingers: [0, 0.1, 1], palm: [0, -1, 0.1] },
  },
  handsUp: {
    arm: 'both',
    elbow: [0.2, 0.08, 0.05],
    hand: [0.31, 0.26, 0.05],
    grip: { fingers: [0.15, 1, 0], palm: [0, 0, 1] },
    far: true,
  },
  arms: {
    arm: 'both',
    elbow: [0.2, -0.16, 0.12],
    hand: [0.27, -0.14, 0.4],
    grip: { fingers: [0.35, 0.15, 1], palm: [-0.6, 0.8, 0] },
  },
  hugOver: {
    arm: 'both',
    elbow: [0.14, -0.04, 0.24],
    hand: [-0.09, -0.08, 0.42],
    grip: { fingers: [-1, 0, 0.15], palm: [0, 0, -1] },
    nod: 0.12,
  },
  hugUnder: {
    arm: 'both',
    elbow: [0.17, -0.22, 0.16],
    hand: [-0.06, -0.26, 0.4],
    grip: { fingers: [-1, 0.1, 0.15], palm: [0, 0, -1] },
    nod: 0.12,
  },
  crossed: {
    arm: 'both',
    elbow: [0.22, -0.12, 0.04],
    hand: [-0.03, -0.12, 0.26],
    grip: { fingers: [-1, 0, 0.1], palm: [0, 0, -1] },
    nod: 0.1,
  },
  toe: {
    arm: 'both',
    elbow: [0.3, -0.12, 0.2],
    hand: [0.07, 0.05, 0.04],
    atFoot: true,
    grip: { fingers: [-0.7, -0.6, 0.3], palm: [-0.6, 0.6, 0] },
    nod: 0.45,
    leg: { knee: [0.1, 0, 0.3], foot: [-0.03, -0.08, 0.36] },
  },
  windup: { arm: 'R', elbow: [0.24, 0.08, -0.12], hand: [0.2, 0.3, -0.22] },
  throw: { arm: 'R', elbow: [0.06, 0.06, 0.26], hand: [0, -0.02, 0.54] },
  handLeft: { arm: 'L', elbow: [0.12, -0.25, 0.02], hand: [0.26, -0.36, 0.08] },
  handRight: {
    arm: 'R',
    elbow: [0.12, -0.25, 0.02],
    hand: [0.26, -0.36, 0.08],
  },
} as const satisfies Record<string, Pose>
export type PoseId = keyof typeof POSES
export type Contact = {
  at: Vector3
  out: Vector3
  reach: number
  scratch?: number
  fingers?: Vector3
}

const from = new Vector3()
const to = new Vector3()
const start = new Vector3()
const swing = new Quaternion()
const parent = new Quaternion()
const own = new Quaternion()
export function aim(
  bone: Object3D,
  end: Object3D,
  target: Vector3,
  share: number,
) {
  bone.updateWorldMatrix(true, true)
  bone.getWorldPosition(start)
  end.getWorldPosition(from).sub(start).normalize()
  to.copy(target).sub(start).normalize()
  swing.setFromUnitVectors(from, to)
  bone.parent!.getWorldQuaternion(parent).invert()
  bone.getWorldQuaternion(own).premultiply(swing).premultiply(parent)
  bone.quaternion.slerp(own, share)
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SIDE = new Vector3(1, 0, 0)
const target = new Vector3()
const joint = new Vector3()
const facing = new Quaternion()
const along = new Vector3()
const across = new Vector3()
const goal = new Vector3()
const bend = new Vector3()
const grasp = new Matrix4()
const flat = new Vector3()
const angles = new Euler()
const SEATED = { knee: [0.03, -0.05, 0.3], foot: [0.02, -0.33, 0.3] } as const
const ON_THIGHS = {
  elbow: [0.12, -0.08, 0.12],
  hand: [-0.13, -0.1, 0.33],
  grip: { fingers: [-0.35, -0.12, 1], palm: [0.1, -1, -0.1] },
} as const
const ON_BELLY = {
  elbow: [0.14, -0.12, 0.06],
  hand: [-0.14, -0.06, 0.33],
  grip: { fingers: [-1, 0.1, 0.35], palm: [-0.35, 0, -1] },
} as const
const PALMS_FACING = {
  fingers: [-0.12, 0.12, 1],
  palm: [-1, 0, -0.12],
} as const
const PALMS_DOWN = { fingers: [0, -0.1, 1], palm: [0, -1, -0.1] } as const
const ELBOWS_ASIDE = [0.3, -0.12, 0.1] as const
const ELBOWS_DOWN = [0.14, -0.26, 0.04] as const
const FINGERS_FLAT = [0.1, 0.16, 0.12] as const
const SCRATCHING = [0.35, 0.75, 0.5] as const
const FINGERS_CLOSED = [1.25, 1.2, 0.6] as const
const SCRATCH_TAKES_S = 0.26
const MAX_ARM_STRETCH = 1.8
const MAX_STRETCH_TO_PET = 2.4
const WRIST_TO_HAND_M = 0.05
const HAND_TO_KNUCKLES_M = 0.065
const HAND_THICKNESS_M = 0.03
const FIST_THICKNESS_M = 0.045
const ALONG = new Vector3(1, 0, 0)
const BONE_TO_PHONE_CM = 9.5
const CURLED_JOINT_ANGLE = 1.15

export function poser(figure: Object3D) {
  const bone = (name: string) => figure.getObjectByName(`Bip01_${name}`)!
  const head = bone('Head')
  const arms = {
    L: ['L_UpperArm', 'L_Forearm', 'L_Hand'].map(bone),
    R: ['R_UpperArm', 'R_Forearm', 'R_Hand'].map(bone),
  }
  const legs = {
    L: ['L_Thigh', 'L_Calf', 'L_Foot'].map(bone),
    R: ['R_Thigh', 'R_Calf', 'R_Foot'].map(bone),
  }
  const leg = legs.R
  const fingers = {
    L: fingersOf('L'),
    R: fingersOf('R'),
  }
  function fingersOf(side: 'L' | 'R') {
    return ['1', '2', '3'].map((finger) =>
      ['', '1', '2'].map((joint) => bone(`${side}_Finger${finger}${joint}`)),
    )
  }
  const curled = ['2', '21', '22', '3', '31', '32', '4', '41', '42'].map(
    (joint) => bone(`R_Finger${joint}`),
  )
  const pointing = ['1', '11', '12'].map((joint) => bone(`R_Finger${joint}`))
  const bent = [
    head,
    ...arms.L,
    ...arms.R,
    ...curled,
    ...pointing,
    ...legs.L,
    ...legs.R,
  ]
  figure.updateWorldMatrix(true, true)
  const ahead = figure
    .getWorldQuaternion(new Quaternion())
    .invert()
    .multiply(head.getWorldQuaternion(new Quaternion()))
  const level = {
    L: ahead.clone(),
    R: ahead.clone(),
  }
  for (const side of ['L', 'R'] as const)
    figure
      .getWorldQuaternion(level[side])
      .invert()
      .multiply(legs[side][2].getWorldQuaternion(new Quaternion()))
  const animated = bent.map((one) => one.quaternion.clone())
  let isBent = false
  const weights = new Map<PoseId, number>()

  const phone = new Mesh(
    new RoundedBoxGeometry(9.5, 1.1, 20, 2, 0.5),
    new MeshStandardMaterial({ color: '#17191b', roughness: 0.25 }),
  )
  phone.castShadow = true
  phone.visible = false
  phone.position.set(
    9,
    BONE_TO_PHONE_CM * Math.cos(HAND_ROLL),
    -BONE_TO_PHONE_CM * Math.sin(HAND_ROLL),
  )
  phone.rotation.x = -HAND_ROLL
  arms.R[2].add(phone)

  function fold([upper, lower, end]: Array<Object3D>, share: number) {
    upper.getWorldPosition(joint)
    lower.getWorldPosition(from)
    const first = from.distanceTo(joint)
    const second = from.distanceTo(end.getWorldPosition(to))
    const reach = Math.min(goal.length(), (first + second) * 0.99)
    goal.setLength(reach)
    const middle = (first ** 2 - second ** 2 + reach ** 2) / (2 * reach)
    along.copy(goal).normalize()
    bend
      .addScaledVector(along, -bend.dot(along))
      .setLength(Math.sqrt(Math.max(0, first ** 2 - middle ** 2)))
      .addScaledVector(along, middle)
    aim(upper, lower, bend.add(joint), share)
    aim(lower, end, goal.add(joint), share)
  }

  const lent = [
    ...arms.L,
    ...arms.R,
    ...fingers.L.flat(),
    ...fingers.R.flat(),
  ].map((one) => ({
    one,
    turn: one.quaternion.clone(),
    at: one.position.clone(),
  }))
  let holds = false
  const headWas = head.quaternion.clone()
  let looks = false

  function hold(
    root: Object3D,
    hand: { side: number; y: number; z: number },
    share: number,
    single = false,
  ) {
    holds = share > 0.01
    if (!holds) return
    for (const { one, turn } of lent) turn.copy(one.quaternion)
    root.updateWorldMatrix(true, false)
    root.getWorldQuaternion(facing)
    const { fingers, palm } = single ? PALMS_DOWN : PALMS_FACING
    for (const side of single ? [-1] : [1, -1]) {
      const [upper, lower, end] = arms[side > 0 ? 'L' : 'R']
      const toward = (into: Vector3, [out, up, front]: Offset) =>
        into.set(out * side, up, front).applyQuaternion(facing)
      upper.getWorldPosition(joint)
      goal.set(hand.side * side, hand.y, hand.z)
      root.localToWorld(goal).sub(joint)
      goal.sub(
        toward(along, fingers).normalize().multiplyScalar(WRIST_TO_HAND_M),
      )
      stretch([upper, lower, end], share)
      toward(bend, ELBOWS_ASIDE)
      fold([upper, lower, end], share)
      turnHand(end, lower, toward, { fingers, palm }, share)
    }
  }

  function look(
    root: Object3D,
    { yaw, pitch, tilt }: { yaw: number; pitch: number; tilt: number },
    share: number,
  ) {
    if (share < 0.01) return
    looks = true
    headWas.copy(head.quaternion)
    root.getWorldQuaternion(own)
    own.multiply(swing.setFromEuler(angles.set(pitch, yaw, tilt, 'YXZ')))
    own.multiply(ahead)
    head.parent!.getWorldQuaternion(parent).invert()
    head.quaternion.slerp(own.premultiply(parent), share)
  }

  function touch(
    root: Object3D,
    { at, out, reach, scratch = 0, fingers: points }: Contact,
    which: 'L' | 'R' = 'R',
    closed = false,
  ) {
    if (reach < 0.01) return
    const arm = arms[which]
    const outwards = which === 'L' ? 1 : -1
    root.getWorldQuaternion(facing)
    if (!holds) for (const { one, turn } of lent) turn.copy(one.quaternion)
    holds = true
    const [upper, lower, end] = arm
    upper.getWorldPosition(joint)
    if (points) flat.copy(points)
    else flat.copy(at).sub(joint).normalize()
    flat.addScaledVector(out, -flat.dot(out))
    if (flat.lengthSq() < 0.01) flat.set(0, 0, 1).applyQuaternion(facing)
    flat.normalize()
    goal
      .copy(at)
      .sub(joint)
      .addScaledVector(flat, -HAND_TO_KNUCKLES_M)
      .addScaledVector(out, HAND_THICKNESS_M)
    stretch(arm, reach, MAX_STRETCH_TO_PET)
    bend
      .set(ELBOWS_DOWN[0] * outwards, ELBOWS_DOWN[1], ELBOWS_DOWN[2])
      .applyQuaternion(facing)
    fold([upper, lower, end], reach)
    turnHand(
      end,
      lower,
      (into, [x, y, z]) => into.set(x, y, z),
      {
        fingers: [flat.x, flat.y, flat.z],
        palm: [-out.x, -out.y, -out.z],
      },
      reach,
    )
    const beat = calm() ? 0 : performance.now() / 1_000 / SCRATCH_TAKES_S
    fingers[which].forEach((finger, index) => {
      const pull = 0.5 + 0.5 * Math.sin((beat - index * 0.12) * Math.PI * 2)
      finger.forEach((part, joint) => {
        const bends = closed
          ? FINGERS_CLOSED[joint]
          : FINGERS_FLAT[joint] + SCRATCHING[joint] * scratch * pull
        part.quaternion.slerp(
          swing.setFromEuler(angles.set(0, 0, bends, 'XYZ')),
          reach,
        )
      })
    })
  }

  function stretch(
    [upper, lower, end]: Array<Object3D>,
    share: number,
    most = MAX_ARM_STRETCH,
  ) {
    upper.getWorldPosition(joint)
    const length =
      lower.getWorldPosition(from).distanceTo(joint) +
      end.getWorldPosition(to).distanceTo(from)
    const longer = MathUtils.clamp((goal.length() * 1.12) / length, 1, most)
    for (const part of [lower, end])
      part.position.multiplyScalar(1 + (longer - 1) * share)
  }

  function before() {
    if (holds) for (const { one, turn } of lent) one.quaternion.copy(turn)
    if (holds || isBent) for (const { one, at } of lent) one.position.copy(at)
    holds = false
    if (looks) head.quaternion.copy(headWas)
    looks = false
    if (isBent)
      bent.forEach((one, index) => one.quaternion.copy(animated[index]))
    isBent = false
  }

  function sit(
    share: number,
    { elbow, hand, grip }: typeof ON_THIGHS | typeof ON_BELLY,
  ) {
    for (const [side, out] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const toward = (into: Vector3, [aside, up, front]: Offset) =>
        into.set(aside * out, up, front).applyQuaternion(facing)
      const foot = legs[side][2]
      toward(goal, SEATED.foot)
      toward(bend, SEATED.knee)
      fold(legs[side], share)
      own.copy(facing).multiply(level[side])
      foot.parent!.getWorldQuaternion(parent).invert()
      foot.quaternion.slerp(own.premultiply(parent), share)

      const [, lower, end] = arms[side]
      toward(goal, hand)
      toward(bend, elbow)
      stretch(arms[side], share)
      fold(arms[side], share)
      turnHand(end, lower, toward, grip, share)
    }
  }

  function turnHand(
    end: Object3D,
    lower: Object3D,
    toward: (into: Vector3, way: Offset) => Vector3,
    { fingers, palm }: { fingers: Offset; palm: Offset },
    share: number,
  ) {
    toward(along, fingers).normalize()
    toward(target, palm)
    across.crossVectors(along, target).normalize()
    target.crossVectors(across, along)
    own.setFromRotationMatrix(grasp.makeBasis(along, target, across))
    const roll = end === arms.L[2] ? -HAND_ROLL : HAND_ROLL
    own.multiply(swing.setFromAxisAngle(ALONG, roll))
    lower.getWorldQuaternion(parent).invert()
    end.quaternion.slerp(own.premultiply(parent), share)
  }

  function after(
    root: Object3D,
    pose: PoseId | null,
    talking: boolean,
    seated: number,
    seconds: number,
    onChair = false,
  ) {
    if (pose && !weights.has(pose)) weights.set(pose, 0)
    phone.visible = talking
    if (!weights.size && seated < 0.01) return
    isBent = true
    bent.forEach((one, index) => animated[index].copy(one.quaternion))
    root.updateWorldMatrix(true, false)
    root.getWorldQuaternion(facing)
    if (seated >= 0.01) sit(seated, onChair ? ON_THIGHS : ON_BELLY)
    for (const [id, weight] of weights) {
      const share = MathUtils.damp(weight, id === pose ? 1 : 0, 10, seconds)
      if (share < 0.01 && id !== pose) {
        weights.delete(id)
        continue
      }
      weights.set(id, share)
      const { arm: which, elbow, hand, ...more }: Pose = POSES[id]
      if (more.leg) {
        const toward = (into: Vector3, [side, up, front]: Offset) =>
          into.set(-side, up, front).applyQuaternion(facing)
        toward(goal, more.leg.foot)
        toward(bend, more.leg.knee)
        fold(leg, share)
      }
      for (const arm of which === 'both' ? (['L', 'R'] as const) : [which]) {
        const [upper, lower, end] = arms[arm]
        upper.getWorldPosition(joint)
        const toward = (into: Vector3, [side, up, front]: Offset) =>
          into
            .set(arm === 'L' ? side : -side, up, front)
            .applyQuaternion(facing)
        toward(goal, hand)
        if (more.strokes && arm === 'L' && !calm()) {
          const along = Math.sin(performance.now() / 700) * 0.05
          goal.add(toward(target, [along, 0, 0]))
        }
        if (more.works === 'stirs' && more.grip)
          spoonHand(goal)
            .sub(joint)
            .addScaledVector(
              toward(target, more.grip.fingers),
              -HAND_TO_KNUCKLES_M,
            )
            .addScaledVector(toward(target, more.grip.palm), -FIST_THICKNESS_M)
        else if (more.works && !calm()) {
          const beat = performance.now()
          const lifted = Math.max(0, Math.sin(beat / 190))
          goal.add(
            toward(
              target,
              more.works === 'scrubs'
                ? [Math.sin(beat / 170) * 0.05, 0, Math.cos(beat / 170) * 0.05]
                : more.works === 'pumps'
                  ? [0, 0.2 * Math.abs(Math.sin(beat / 145)), 0]
                  : [-0.06 * lifted, 0.15 * lifted, -0.08 * lifted],
            ),
          )
        }
        const at = more.atHead ? head : more.atFoot ? leg[2] : null
        if (at) goal.add(at.getWorldPosition(target)).sub(joint)
        toward(bend, elbow)
        if (more.far) stretch(arms[arm], share)
        fold(arms[arm], share)
        if (more.grip) turnHand(end, lower, toward, more.grip, share)
      }
      if (more.points || more.fist)
        for (const joint of curled) joint.rotateZ(CURLED_JOINT_ANGLE * share)
      if (more.fist)
        for (const joint of pointing) joint.rotateZ(CURLED_JOINT_ANGLE * share)
      if (more.nod !== undefined) {
        own
          .copy(facing)
          .multiply(swing.setFromAxisAngle(SIDE, more.nod))
          .multiply(ahead)
        head.parent!.getWorldQuaternion(parent).invert()
        head.quaternion.slerp(own.premultiply(parent), share)
      }
      if (more.phone) phone.visible = true
    }
  }

  return {
    eyes: (into: Vector3) => head.getWorldPosition(into),
    before,
    after,
    hold,
    look,
    touch,
    dispose: () => {
      phone.geometry.dispose()
      phone.material.dispose()
    },
  }
}
