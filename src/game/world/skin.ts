import { SkinnedMesh, Vector3 } from 'three'
import type { Object3D, Ray } from 'three'

const SKIN_POINTS = 420
const SKIN_COUNTS_WITHIN_M = 0.035
const TIP = 0.01

const point = new Vector3()
const toEye = new Vector3()

function spread(mesh: SkinnedMesh) {
  const { position, _hair: hair } = mesh.geometry.attributes
  for (let cell = 0.02; ; cell *= 1.2) {
    const taken = new Map<string, number>()
    for (let index = 0; index < position.count; index++) {
      if (hair && hair.getW(index) < 0.05) continue
      mesh.getVertexPosition(index, point)
      const key = [point.x, point.y, point.z]
        .map((value) => Math.round(value / cell))
        .join()
      if (!taken.has(key)) taken.set(key, index)
    }
    if (taken.size <= SKIN_POINTS) return [...taken.values()]
  }
}

export type Skin = ReturnType<typeof skinOf>

export function skinOf(body: Object3D) {
  let mesh: SkinnedMesh | null = null
  body.traverse((part) => {
    if (!(part instanceof SkinnedMesh) || part.userData.isFur) return
    const size = part.geometry.attributes.position.count
    if (!mesh || size > mesh.geometry.attributes.position.count) mesh = part
  })
  if (!mesh) return null
  const skin: SkinnedMesh = mesh
  const { position, normal: normals } = skin.geometry.attributes
  const points = spread(skin).map((index) => ({
    index,
    at: new Vector3(),
    out: new Vector3(),
  }))

  let isOld = true
  function fresh() {
    if (!isOld) return points
    isOld = false
    skin.updateWorldMatrix(true, false)
    for (const { index, at, out } of points) {
      at.fromBufferAttribute(position, index)
      out.fromBufferAttribute(normals, index).multiplyScalar(TIP).add(at)
      skin.applyBoneTransform(index, at)
      skin.applyBoneTransform(index, out)
      at.applyMatrix4(skin.matrixWorld)
      out.applyMatrix4(skin.matrixWorld).sub(at).normalize()
    }
    return points
  }

  function blend(
    farOf: (one: (typeof points)[number]) => number,
    into: { at: Vector3; out: Vector3 },
  ) {
    let nearest = Infinity
    for (const one of fresh()) nearest = Math.min(nearest, farOf(one))
    if (nearest === Infinity) return Infinity
    let sum = 0
    into.at.set(0, 0, 0)
    into.out.set(0, 0, 0)
    for (const one of points) {
      const far = farOf(one)
      if (far > nearest + SKIN_COUNTS_WITHIN_M * 4) continue
      const weight = Math.exp(-(((far - nearest) / SKIN_COUNTS_WITHIN_M) ** 2))
      sum += weight
      into.at.addScaledVector(one.at, weight)
      into.out.addScaledVector(one.out, weight)
    }
    into.at.divideScalar(sum)
    into.out.normalize()
    return nearest
  }

  return {
    get points() {
      return fresh()
    },
    update() {
      isOld = true
    },
    near: (place: Vector3, into: { at: Vector3; out: Vector3 }) =>
      blend(({ at }) => at.distanceTo(place), into),
    under(ray: Ray, into: { at: Vector3; out: Vector3 }) {
      let front = Infinity
      for (const { at } of fresh())
        front = Math.min(front, at.distanceTo(ray.origin))
      return blend(({ at, out }) => {
        toEye.copy(ray.origin).sub(at)
        const away = toEye.length()
        if (out.dot(toEye) < away * 0.15) return Infinity
        return ray.distanceToPoint(at) + (away - front) * 0.1
      }, into)
    },
  }
}
