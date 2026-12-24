import { Bone, InstancedMesh, Mesh } from 'three'
import type { Camera, Object3D } from 'three'

/**
 * Metres from the camera at home to what it looks at. Whatever is further away
 * has to be faster to be seen moving.
 */
const HOME_CAMERA_DISTANCE_M = 8
/** What changes its shape and not its place counts as this fast, in metres a second. */
const RESHAPING_COUNTS_AS_SPEED = 0.15

type Seen = { at: Array<number>; shape: number }

/** Goes up whenever a mesh gets other corners, or other copies of itself. */
const shapeOf = (part: Object3D) => {
  if (!(part instanceof Mesh)) return 0
  const { id, attributes } = part.geometry
  const { version = 0 } = attributes.position as { version?: number }
  return part instanceof InstancedMesh
    ? id * 1e6 + version + part.instanceMatrix.version + part.count
    : id * 1e6 + version
}

/** Measures how fast the fastest thing in a scene moved since the last time. */
export function speedometer() {
  const seen = new WeakMap<Object3D, Seen>()

  /** Metres that the furthest corner of something moved. */
  const wayOf = (part: Object3D, radius: number) => {
    const { elements } = part.matrixWorld
    const last = seen.get(part)
    if (!last) {
      seen.set(part, { at: [...elements], shape: shapeOf(part) })
      return 0
    }
    const { at } = last
    let [place, turn] = [0, 0]
    for (let i = 0; i < 16; i++) {
      const off = elements[i] - at[i]
      if (!off) continue
      if (i >= 12) place += off * off
      else turn += off * off
      at[i] = elements[i]
    }
    return Math.sqrt(place) + (turn && Math.sqrt(turn) * radius)
  }

  return (scene: Object3D, camera: Camera, seconds: number) => {
    let most = wayOf(camera, HOME_CAMERA_DISTANCE_M)
    const { elements: eye } = camera.matrixWorld
    const look = (part: Object3D) => {
      if (!part.visible) return
      if (part instanceof Mesh || part instanceof Bone) {
        const { boundingSphere = null } =
          part instanceof Mesh ? part.geometry : {}
        let way = wayOf(part, boundingSphere?.radius ?? 0)
        const last = seen.get(part)!
        const shape = shapeOf(part)
        if (shape !== last.shape) {
          last.shape = shape
          way = Math.max(way, RESHAPING_COUNTS_AS_SPEED * seconds)
        }
        if (way > most) {
          const { elements } = part.matrixWorld
          const far = Math.hypot(
            elements[12] - eye[12],
            elements[13] - eye[13],
            elements[14] - eye[14],
          )
          most = Math.max(most, way * Math.min(1, HOME_CAMERA_DISTANCE_M / far))
        }
      }
      for (const child of part.children) look(child)
    }
    look(scene)
    return seconds ? most / seconds : 0
  }
}
