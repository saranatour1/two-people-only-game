import { Matrix4, Vector3 } from 'three'
import type { Object3D, Skeleton } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { aim } from '../../features/moves/poses'
import { WRIST_TO_HAND_M, outlineOf, pullAt, unsqueezed } from './shape'

/** How thick an arm is at the elbow, halfway down and at the hand, in metres. */
const [ELBOW, FOREARM, HAND] = [0.07, 0.065, 0.085]

const share = new Matrix4()
const bend = new Matrix4()
const straight = new Matrix4()
const spot = new Vector3()
const elbow = new Vector3()
const wrist = new Vector3()
const palm = new Vector3()
const held = new Vector3()
const middle = new Vector3()
const push = new Vector3()
const more = new Vector3()

/**
 * Keeps the arms out of the body. The animations come from thinner people, and
 * bellies come in all widths, so whatever an arm does, its elbow and its hand
 * are moved out to where the body ends. Call `before` ahead of the animation of
 * each frame and `after` once every pose is in place.
 */
export function arms(
  figure: Object3D,
  skeleton: Skeleton,
  look: Pick<Look, 'outfit'>,
) {
  const widthAt = outlineOf(look)
  const bone = (name: string) => figure.getObjectByName(`Bip01_${name}`)!
  const both = (['L', 'R'] as const).map((side) => {
    const [upper, lower, hand] = ['UpperArm', 'Forearm', 'Hand'].map((part) =>
      bone(`${side}_${part}`),
    )
    const [from, to] = [lower, hand].map((part) =>
      part.getWorldPosition(new Vector3()),
    )
    const reach = to
      .clone()
      .sub(from)
      .normalize()
      .multiplyScalar(WRIST_TO_HAND_M)
    return {
      upper,
      lower,
      hand,
      /** The middle of the hand, seen from the wrist. */
      palm: hand.worldToLocal(to.add(reach)),
      posed: [upper, lower].map((part) => part.quaternion.clone()),
    }
  })

  /** How the body has bent at a height, from how it was made to how it is. */
  function bendAt(y: number) {
    bend.elements.fill(0)
    for (const [name, weight] of pullAt(y)) {
      const i = skeleton.bones.findIndex((one) => one.name === name)
      share.multiplyMatrices(
        skeleton.bones[i].matrixWorld,
        skeleton.boneInverses[i],
      )
      share.elements.forEach((value, at) => {
        bend.elements[at] += value * weight
      })
    }
    return bend
  }

  /** Adds to `into` the way out for something `thick` at a place in the room. */
  function wayOut(
    place: Vector3,
    thick: number,
    tucked: number,
    into: Vector3,
  ) {
    let y = 1
    // The height decides how it is bent, and the bend decides the height.
    for (let i = 0; i < 3; i++) {
      straight.copy(bendAt(y)).invert()
      y = unsqueezed(spot.copy(place).applyMatrix4(straight).y, tucked)
    }
    const { half, deep } = widthAt(y, tucked)
    if (!half) return
    const [wide, thin] = [half + thick, deep + thick]
    const away = Math.hypot(spot.x / wide, spot.z / thin)
    if (away >= 1) return
    const out = 1 / Math.max(away, 0.05)
    spot.setX(spot.x * out).setZ(spot.z * out)
    into.add(spot.applyMatrix4(bend)).sub(place)
  }

  let moved = false
  return {
    before() {
      if (!moved) return
      moved = false
      for (const { upper, lower, posed } of both) {
        upper.quaternion.copy(posed[0])
        lower.quaternion.copy(posed[1])
      }
    },
    /**
     * `tucked` is how far the body is squeezed up, from 0 to 1. `holding` is how
     * firmly the hands hold something: they stay at it, even when the body sways.
     */
    after(tucked: number, holding: number) {
      moved = true
      figure.updateWorldMatrix(true, true)
      for (const { upper, lower, hand, palm: inHand, posed } of both) {
        posed[0].copy(upper.quaternion)
        posed[1].copy(lower.quaternion)
        hand.getWorldPosition(held)
        // Once for most of it, and once for what turning the arm undid.
        for (let round = 0; round < 2; round++) {
          lower.getWorldPosition(elbow)
          wayOut(elbow, ELBOW, tucked, push.set(0, 0, 0))
          if (push.lengthSq() > 1e-8) aim(upper, lower, push.add(elbow), 1)

          lower.getWorldPosition(elbow)
          hand.getWorldPosition(wrist)
          hand.localToWorld(palm.copy(inHand))
          wayOut(palm, HAND, tucked, push.set(0, 0, 0))
          middle.lerpVectors(elbow, wrist, 0.5)
          wayOut(middle, FOREARM, tucked, more.set(0, 0, 0))
          // The end of the arm has to move further than the middle of it.
          more.multiplyScalar(1.5)
          if (more.lengthSq() > push.lengthSq()) push.copy(more)
          push.add(wrist).lerp(held, holding)
          if (push.distanceToSquared(wrist) > 1e-8) aim(lower, hand, push, 1)
        }
      }
    },
  }
}
