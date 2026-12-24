import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Place } from '../../../../convex/lib/care'

const boneAt = (body: Object3D, ...names: Array<string>) => {
  for (const name of names) {
    const bone = body.getObjectByName(name)
    if (bone) return bone.getWorldPosition(new Vector3())
  }
  return body.getWorldPosition(new Vector3())
}

/** Where its head is in the room. */
export const headOf = (body: Object3D) => boneAt(body, 'head', 'Head')

/** Where its bones are in the room, whatever model it is. */
function bonesOf(body: Object3D) {
  const head = boneAt(body, 'head', 'Head')
  const chest = boneAt(body, 'chest', 'Chest')
  const hips = boneAt(body, 'hips', 'Hips')
  const tail = boneAt(body, 'tail3', 'Tail3', 'tail2')
  const ahead = head.clone().sub(hips).setY(0).normalize()
  return { head, chest, hips, tail, ahead }
}

/** Where its parts are in the room, for the camera and the mouse. */
export function partsOf(body: Object3D): Record<Place, Vector3> {
  const { head, chest, hips, tail, ahead } = bonesOf(body)
  const middle = chest.clone().lerp(hips, 0.5)
  return {
    chin: head
      .clone()
      .addScaledVector(ahead, 0.09)
      .setY(head.y - 0.05),
    cheeks: head
      .clone()
      .addScaledVector(ahead, 0.05)
      .setY(head.y + 0.03),
    back: middle.clone().setY(middle.y + 0.08),
    belly: middle.clone().setY(middle.y - 0.13),
    tail,
  }
}

/** In front of its nose, where it can smell a hand that is new to it. */
export function noseOf(body: Object3D): Vector3 {
  const { head, ahead } = bonesOf(body)
  return head.addScaledVector(ahead, 0.24).setY(head.y - 0.03)
}

const middle = new Quaternion()

/** Where its tongue comes out, and which way. Null before it has one. */
export function mouthOf(body: Object3D) {
  const mouth = body.userData.mouth as Object3D | undefined
  if (!mouth) return null
  return {
    at: mouth.getWorldPosition(new Vector3()),
    ahead: new Vector3(0, 0, 1).applyQuaternion(
      mouth.getWorldQuaternion(middle),
    ),
  }
}

/** The paw that it gives. */
export const pawOf = (body: Object3D, at: Vector3) =>
  (body.userData.paw as Object3D).getWorldPosition(at)

/**
 * Where a hand is in one stroke over a place, with `share` from 0 to 1. The
 * hand comes from the side of whoever it belongs to, and goes with the fur.
 * This is close to the skin, not on it.
 */
export function strokeAt(
  body: Object3D,
  place: Place,
  from: { x: number; z: number },
  share: number,
): Vector3 {
  const { head, chest, hips, tail, ahead } = bonesOf(body)
  const side = new Vector3(ahead.z, 0, -ahead.x)
  if (side.x * (from.x - hips.x) + side.z * (from.z - hips.z) < 0) side.negate()
  const { lerp } = MathUtils
  /** Scratching goes to and fro. */
  const scratch = Math.sin(share * Math.PI * 4)
  switch (place) {
    case 'back':
      return chest
        .lerp(hips, lerp(-0.25, 0.9, share))
        .addScaledVector(side, 0.02)
        .setY(Math.max(chest.y, hips.y) + 0.2)
    case 'tail':
      return hips
        .lerp(tail, lerp(-0.1, 1.05, share))
        .add(new Vector3(0, 0.1 * (1 - share), 0))
    case 'cheeks':
      return head
        .addScaledVector(ahead, lerp(0.07, -0.05, share))
        .addScaledVector(side, 0.075)
        .add(new Vector3(0, 0.03 + 0.05 * share, 0))
    case 'chin':
      return head
        .addScaledVector(ahead, 0.075 + scratch * 0.02)
        .addScaledVector(side, 0.03)
        .add(new Vector3(0, -0.105, 0))
    case 'belly':
      return chest
        .lerp(hips, lerp(0.15, 0.85, share))
        .addScaledVector(side, 0.14)
        .add(new Vector3(0, -0.12 + scratch * 0.01, 0))
  }
}
