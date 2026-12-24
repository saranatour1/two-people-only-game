import type { View } from '../care/close-up'
import { isClear } from '../../world/path.ts'
import type { Level } from '../../world/levels'
import type { Scene } from '../../world/pet-places'

/** From your middle to where its nose is when it stands, in metres. */
export const NOSE_TO_YOU_M = 0.44

/** Sitting, its face is this much of `reach` ahead of its middle. */
const SITTING_FACE_SHARE = 0.45
const faceOf = ({ x, z, turn }: Scene, reach: number) => ({
  x: x + Math.sin(turn) * reach * SITTING_FACE_SHARE,
  z: z + Math.cos(turn) * reach * SITTING_FACE_SHARE,
})

/** From the side, where you see its tongue and your hand, in radians. */
const CAMERA_ANGLE = 1.45
const AWAY = { wide: 1.6, narrow: 2.4 }

/** On which side of a pet that sits at `scene` the camera goes. */
export function sideOf(
  { bounds, blocks }: Pick<Level, 'bounds' | 'blocks'>,
  scene: Scene,
  reach: number,
): number {
  const face = faceOf(scene, reach)
  const score = (way: number) => {
    const eye = {
      x: face.x + Math.sin(way) * AWAY.wide,
      z: face.z + Math.cos(way) * AWAY.wide,
    }
    // The walls behind the flat stand. The others are cut away.
    const isInWall = eye.x < bounds.minX + 0.2 || eye.z < bounds.minZ + 0.2
    return (
      (isInWall ? -6 : 0) +
      (isClear({ bounds, blocks }, eye, face, 0.05) ? 1 : 0) +
      (eye.x + eye.z) * 0.1
    )
  }
  const [one, other] = [scene.turn + CAMERA_ANGLE, scene.turn - CAMERA_ANGLE]
  return score(one) >= score(other) ? one : other
}

/** What the camera sees from there. */
export const viewFrom =
  (scene: Scene, way: number, { reach, top }: { reach: number; top: number }) =>
  (width: number, height: number): View => {
    const away = width < height ? AWAY.narrow : AWAY.wide
    return {
      at: { ...faceOf(scene, reach), y: top * 0.62 },
      way,
      away,
      above: away * 0.36,
    }
  }
