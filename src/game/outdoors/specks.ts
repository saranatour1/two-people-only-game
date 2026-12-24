import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Mesh, PerspectiveCamera, Sphere, Vector3 } from 'three'
import type { Object3D } from 'three'

/** Anything less wide than this many pixels is left out. */
const SMALLEST_SEEN_PX = 1.5
/** Seconds between two looks, for what is new or moves. */
const LOOKS_EVERY_S = 0.25
/** Metres the camera goes before it is time for the next look. */
const LOOKS_AFTER_CAMERA_MOVES_M = 2

const bounds = new Sphere()

/**
 * Leaves out what is too far away to see, and brings back the rest. `detail` is
 * how many pixels one metre takes up at a distance of one metre.
 */
export function hideSpecks(scene: Object3D, eye: Vector3, detail: number) {
  scene.traverse((part) => {
    // These three are large, or many, or a person.
    if (!(part instanceof Mesh) || !part.frustumCulled) return
    if ('isInstancedMesh' in part || 'isSkinnedMesh' in part) return
    const { geometry } = part
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    bounds.copy(geometry.boundingSphere!).applyMatrix4(part.matrixWorld)
    const away = bounds.center.distanceTo(eye) - bounds.radius
    // Not `visible`, which belongs to whoever made the part.
    if (bounds.radius * 2 * detail < SMALLEST_SEEN_PX * away)
      part.layers.disableAll()
    else part.layers.set(0)
  })
}

/** Keeps `hideSpecks` up to date with the camera. */
export function Specks() {
  const last = useRef({ at: new Vector3(Infinity), ago: 0 })
  useFrame(({ camera, scene, size, gl }, delta) => {
    const { current } = last
    current.ago += delta
    if (!(camera instanceof PerspectiveCamera)) return
    if (
      current.ago < LOOKS_EVERY_S &&
      current.at.distanceTo(camera.position) < LOOKS_AFTER_CAMERA_MOVES_M
    )
      return
    current.ago = 0
    current.at.copy(camera.position)
    const slope = Math.tan((camera.fov / 360) * Math.PI)
    hideSpecks(
      scene,
      camera.position,
      (size.height * gl.getPixelRatio()) / (2 * slope),
    )
  })
  return null
}
