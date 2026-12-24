import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'
import { footAt } from './gait.ts'
import { aim } from './poses'

/** From the ankle to the middle of the shoe, and how high it is, in metres. */
const ANKLE_TO_SHOE = { ahead: 0.045, up: 0.058 }
/** How far apart the feet land. */
const FEET_APART_M = 0.09
/** Legs of clay: they go into the body a little, and stretch a little. */
const [SHORTEST, LONGEST] = [0.45, 1.14]
/** How much longer than the way to the foot a leg is, so that the knee shows. */
const LEG_LONGER_THAN_REACH = 1.015

/**
 * Kneeling, in metres from between the knees: where each knee and each foot is,
 * and how far the toes point down behind.
 */
const KNEELING_LEGS = { side: 0.135, up: 0.075, ahead: 0.27 }
const FOOT = { side: 0.12, up: 0.075, ahead: -0.13, pitch: 1.35 }

/**
 * Sitting, in metres from the hip: the knee on the edge of the cushion, and how
 * long the leg is from there. The feet swing a little, in radians, one after
 * the other.
 */
const DANGLING_LEGS = {
  knee: { side: 0.03, up: -0.02, ahead: 0.47 },
  down: 0.31,
  out: 0.2,
  swings: 0.09,
  every: 2.9,
}
/** How far the knees of somebody who bends them are ahead of the leg. */
const BENT_KNEE_AHEAD = 0.7

/** Where the middle of each sole is, and how far the toes point down. */
export type Soles = Record<'L' | 'R', { at: Vector3; pitch: number }>

const other = new Vector3()
const target = new Vector3()
const hip = new Vector3()
const knee = new Vector3()
const down = new Vector3()
const ahead = new Vector3()
const sole = new Vector3()
const facing = new Quaternion()
const parent = new Quaternion()
const own = new Quaternion()
const tilt = new Quaternion()
const SIDE = new Vector3(1, 0, 0)

/**
 * Puts the feet where `footAt` wants them. Call `before` ahead of the animation
 * of each frame and `after` behind it, for the same reason as in poses.ts.
 */
export function legs(figure: Object3D) {
  const bone = (name: string) => figure.getObjectByName(`Bip01_${name}`)!
  figure.updateWorldMatrix(true, true)
  const straight = figure.getWorldQuaternion(new Quaternion()).invert()
  const both = (['L', 'R'] as const).map((side) => {
    const [thigh, calf, foot, toes] = ['Thigh', 'Calf', 'Foot', 'Toe0'].map(
      (part) => bone(`${side}_${part}`),
    )
    return {
      thigh,
      calf,
      foot,
      toes,
      side: side === 'L' ? 1 : -1,
      /** Half a round after the other one. */
      late: side === 'L' ? 0 : 0.5,
      lengths: [calf.position.clone(), foot.position.clone()],
      flat: straight.clone().multiply(foot.getWorldQuaternion(own)),
      toe: toes.quaternion.clone(),
      animated: [thigh, calf, foot, toes].map((part) =>
        part.quaternion.clone(),
      ),
    }
  })
  let moved = false

  /** Remembers what the animation did, so that `before` can put it back. */
  function keep() {
    if (moved) return
    moved = true
    for (const { thigh, calf, foot, toes, animated } of both)
      [thigh, calf, foot, toes].forEach((part, i) =>
        animated[i].copy(part.quaternion),
      )
  }

  function before() {
    if (!moved) return
    moved = false
    for (const { thigh, calf, foot, toes, lengths, animated } of both) {
      ;[thigh, calf, foot, toes].forEach((part, i) =>
        part.quaternion.copy(animated[i]),
      )
      calf.position.copy(lengths[0])
      foot.position.copy(lengths[1])
    }
  }

  /** `share` is how much of it is running, and not walking or standing. */
  function after(
    root: Object3D,
    { share, steps, metres }: { share: number; steps: number; metres: number },
  ) {
    if (share < 0.01) return
    keep()
    root.updateWorldMatrix(true, true)
    root.getWorldQuaternion(facing)
    for (const leg of both) {
      const step = footAt(steps + leg.late, metres)
      target
        .set(
          leg.side * FEET_APART_M,
          ANKLE_TO_SHOE.up + step.up + Math.max(0, Math.sin(step.pitch)) * 0.03,
          step.ahead - ANKLE_TO_SHOE.ahead,
        )
        .applyMatrix4(root.matrixWorld)

      reach(leg, step.pitch, share)
    }
  }

  /** Brings the shoe of a leg to `target`, with the knee in front. */
  function reach(
    { thigh, calf, foot, toes, lengths, flat, toe }: (typeof both)[number],
    pitch: number,
    share: number,
  ) {
    thigh.getWorldPosition(hip)
    const upper = calf.getWorldPosition(knee).distanceTo(hip)
    const lower = foot.getWorldPosition(down).distanceTo(knee)
    const way = target.distanceTo(hip)
    const size = MathUtils.clamp(
      (way * LEG_LONGER_THAN_REACH) / (upper + lower),
      SHORTEST,
      LONGEST,
    )
    const real = MathUtils.lerp(1, size, share)
    calf.position.copy(lengths[0]).multiplyScalar(real)
    foot.position.copy(lengths[1]).multiplyScalar(real)

    // The knee is in front of the line from the hip to the foot.
    const [one, two] = [upper * size, lower * size]
    const far = Math.min(way, (one + two) * 0.999)
    down.copy(target).sub(hip).normalize()
    const middle = (one ** 2 - two ** 2 + far ** 2) / (2 * far)
    ahead.set(0, 0, 1).applyQuaternion(facing)
    ahead.addScaledVector(down, -ahead.dot(down)).normalize()
    knee
      .copy(hip)
      .addScaledVector(down, middle)
      .addScaledVector(ahead, Math.sqrt(Math.max(0, one ** 2 - middle ** 2)))
    aim(thigh, calf, knee, share)
    aim(calf, foot, target, share)

    own.copy(facing).multiply(tilt.setFromAxisAngle(SIDE, pitch)).multiply(flat)
    calf.getWorldQuaternion(parent).invert()
    foot.quaternion.slerp(own.premultiply(parent), share)
    toes.quaternion.slerp(toe, share)
  }

  /** Puts both soles somewhere in the room, such as on the pedals of a bike. */
  function stand(root: Object3D, soles: Soles) {
    keep()
    root.updateWorldMatrix(true, true)
    root.getWorldQuaternion(facing)
    for (const leg of both) {
      const { at, pitch } = soles[leg.side > 0 ? 'L' : 'R']
      target
        .set(0, ANKLE_TO_SHOE.up, -ANKLE_TO_SHOE.ahead)
        .applyQuaternion(facing)
        .add(at)
      reach(leg, pitch, 1)
    }
  }

  /** Puts the knees on the floor and the feet behind them, by `share`. */
  function kneel(root: Object3D, share: number) {
    if (share < 0.01) return
    keep()
    root.updateWorldMatrix(true, true)
    root.getWorldQuaternion(facing)
    for (const leg of both) {
      const { thigh, calf, foot, toes } = leg
      knee.set(
        leg.side * KNEELING_LEGS.side,
        KNEELING_LEGS.up,
        KNEELING_LEGS.ahead,
      )
      root.localToWorld(knee)
      target.set(leg.side * FOOT.side, FOOT.up, FOOT.ahead)
      root.localToWorld(target)
      // Clay legs are as long as they need to be.
      thigh.getWorldPosition(hip)
      const upper = calf.getWorldPosition(down).distanceTo(hip)
      const lower = foot.getWorldPosition(sole).distanceTo(down)
      calf.position.multiplyScalar(
        MathUtils.lerp(1, knee.distanceTo(hip) / upper, share),
      )
      foot.position.multiplyScalar(
        MathUtils.lerp(1, target.distanceTo(knee) / lower, share),
      )
      aim(thigh, calf, knee, share)
      aim(calf, foot, target, share)
      own
        .copy(facing)
        .multiply(tilt.setFromAxisAngle(SIDE, FOOT.pitch))
        .multiply(leg.flat)
      calf.getWorldQuaternion(parent).invert()
      foot.quaternion.slerp(own.premultiply(parent), share)
      toes.quaternion.slerp(leg.toe, share)
    }
  }

  /**
   * Bends the knees over feet that stand still, or lets the legs hang down from
   * a seat, or anything in between. `edge` is where they stand in the room.
   */
  function sit(
    root: Object3D,
    edge: { x: number; z: number },
    {
      lift,
      kick,
      crouch,
      floor,
      time,
    }: {
      lift: number
      kick: number
      crouch: number
      /** How high the floor is under them. */
      floor: number
      time: number
    },
  ) {
    const share = Math.min(1, Math.max(lift, crouch / 0.02))
    if (share < 0.01) return
    keep()
    root.updateWorldMatrix(true, true)
    root.getWorldQuaternion(facing)
    ahead.set(0, 0, 1).applyQuaternion(facing)
    for (const leg of both) {
      const { thigh, calf, foot, toes } = leg
      thigh.getWorldPosition(hip)
      // Standing: straight up from the shoe, with the knee where there is room.
      target
        .set(leg.side * FEET_APART_M, 0, -ANKLE_TO_SHOE.ahead)
        .applyQuaternion(facing)
        .add(sole.set(edge.x, floor + ANKLE_TO_SHOE.up, edge.z))
      knee
        .lerpVectors(hip, target, 0.5)
        .addScaledVector(ahead, crouch * BENT_KNEE_AHEAD)
      // Sitting: over the edge of the cushion.
      const beat = (time / DANGLING_LEGS.every + leg.late * 0.6) * Math.PI * 2
      const swing =
        DANGLING_LEGS.out + kick + DANGLING_LEGS.swings * Math.sin(beat)
      const { side, up, ahead: far } = DANGLING_LEGS.knee
      down
        .set(leg.side * side, up, far)
        .applyQuaternion(facing)
        .add(hip)
      knee.lerp(down, lift)
      other
        .set(
          leg.side * 0.01,
          -Math.cos(swing) * DANGLING_LEGS.down,
          Math.sin(swing) * DANGLING_LEGS.down,
        )
        .applyQuaternion(facing)
        .add(down)
      target.lerp(other, lift)

      const upper = calf.getWorldPosition(down).distanceTo(hip)
      const lower = foot.getWorldPosition(sole).distanceTo(down)
      calf.position.multiplyScalar(
        MathUtils.lerp(1, knee.distanceTo(hip) / upper, share),
      )
      foot.position.multiplyScalar(
        MathUtils.lerp(1, target.distanceTo(knee) / lower, share),
      )
      aim(thigh, calf, knee, share)
      aim(calf, foot, target, share)
      own
        .copy(facing)
        .multiply(tilt.setFromAxisAngle(SIDE, -lift * swing))
        .multiply(leg.flat)
      calf.getWorldQuaternion(parent).invert()
      foot.quaternion.slerp(own.premultiply(parent), share)
      toes.quaternion.slerp(leg.toe, share)
    }
  }

  return { before, after, kneel, keep, sit, stand }
}
