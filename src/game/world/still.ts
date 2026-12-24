import { InstancedMesh, Mesh, SkinnedMesh } from 'three'
import type { Object3D } from 'three'

const RESTLESS_FOR_S = 1

type Seen = { at: Array<number>; key: string; movedAt: number }

const keyOf = (mesh: Mesh) => {
  const { uuid, attributes } = mesh.geometry
  const { version } = attributes.position as { version?: number }
  return mesh instanceof InstancedMesh
    ? `${uuid}:${version}:${mesh.count}:${mesh.instanceMatrix.version}`
    : `${uuid}:${version}`
}

export function sorter() {
  const seen = new WeakMap<Mesh, Seen>()
  let before: Array<Mesh> = []

  const hasMoved = (mesh: Mesh, now: number) => {
    const { elements } = mesh.matrixWorld
    const key = keyOf(mesh)
    const last = seen.get(mesh)
    if (!last) {
      seen.set(mesh, { at: [...elements], key, movedAt: -Infinity })
      return false
    }
    if (last.key !== key || elements.some((part, i) => part !== last.at[i])) {
      last.key = key
      last.at = [...elements]
      last.movedAt = now
    }
    return now - last.movedAt < RESTLESS_FOR_S
  }

  return (scene: Object3D, now: number) => {
    const moving: Array<Mesh> = []
    const still: Array<Mesh> = []
    const look = (part: Object3D, walks: boolean) => {
      if (!part.visible) return
      const isWalker = walks || Boolean(part.userData.walks)
      if (part instanceof Mesh && part.castShadow && part.layers.mask) {
        const moves =
          isWalker || part instanceof SkinnedMesh || hasMoved(part, now)
        ;(moves ? moving : still).push(part)
      }
      for (const child of part.children) look(child, isWalker)
    }
    look(scene, false)
    const changed =
      still.length !== before.length ||
      still.some((mesh, index) => mesh !== before[index])
    before = still
    return { moving, still, changed }
  }
}
