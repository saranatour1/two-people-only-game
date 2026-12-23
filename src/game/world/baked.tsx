import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
} from 'three'
import type { Group, Texture } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Piece = Mesh<BufferGeometry, MeshStandardMaterial>

const picture = (texture: Texture | null) => texture?.uuid ?? '-'

/** Two materials that differ only in colour can be drawn together. */
function likeness(material: MeshStandardMaterial) {
  const { emissive, emissiveIntensity, roughness, metalness } = material
  return [
    ...[material.map, material.normalMap, material.roughnessMap].map(picture),
    picture(material.emissiveMap),
    emissive.getHexString(),
    emissiveIntensity,
    roughness,
    metalness,
    material.transparent ? material.uuid : '',
    material.side,
    material.alphaTest,
  ].join()
}

const white = new Color('#ffffff')

/** The mesh as plain numbers in room coordinates, with its colour painted on. */
function flatten(mesh: Piece, toRoom: Matrix4) {
  const source = mesh.geometry
  const count = source.attributes.position.count
  const flat = new BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
  ] as const) {
    const from = source.getAttribute(name)
    const to = new Float32Array(count * size)
    if (from)
      for (let index = 0; index < count; index++)
        for (let part = 0; part < size; part++)
          to[index * size + part] = from.getComponent(index, part)
    flat.setAttribute(name, new BufferAttribute(to, size))
  }
  const { color } = mesh.material
  const colors = new Float32Array(count * 3)
  for (let index = 0; index < count; index++) color.toArray(colors, index * 3)
  flat.setAttribute('color', new BufferAttribute(colors, 3))
  const order = source.index
    ? Array.from({ length: source.index.count }, (_, at) =>
        source.index!.getX(at),
      )
    : Array.from({ length: count }, (_, at) => at)
  flat.setIndex(order)
  return flat.applyMatrix4(toRoom.multiply(mesh.matrixWorld))
}

/**
 * Furniture that never moves or changes. Hundreds of pieces are joined into
 * one mesh per material, so the graphics card draws the room in a few strokes.
 */
export function Baked({ children }: { children: ReactNode }) {
  const pieces = useRef<Group>(null)
  const joined = useRef<Group>(null)
  useLayoutEffect(() => {
    const room = joined.current
    if (!pieces.current || !room) return
    pieces.current.updateWorldMatrix(true, true)
    room.updateWorldMatrix(true, false)
    const kinds = new Map<string, Array<Piece>>()
    pieces.current.traverse((part) => {
      // What shines by itself, such as the view out of a window, goes on changing.
      if (
        !(part instanceof Mesh) ||
        !(part.material instanceof MeshStandardMaterial)
      )
        return
      const piece = part as Piece
      const key = `${likeness(piece.material)}${piece.castShadow}`
      kinds.set(key, [...(kinds.get(key) ?? []), piece])
    })
    const made: Array<Piece> = []
    for (const meshes of kinds.values()) {
      const flats = meshes.map((mesh) =>
        flatten(mesh, room.matrixWorld.clone().invert()),
      )
      const material = meshes[0].material.clone()
      material.color.set(white)
      material.vertexColors = true
      const whole = new Mesh(mergeGeometries(flats), material)
      whole.castShadow = meshes[0].castShadow
      whole.receiveShadow = true
      flats.forEach((flat) => flat.dispose())
      made.push(whole)
      meshes.forEach((mesh) => (mesh.visible = false))
    }
    room.add(...made)
    // None of the pieces moves again, so nobody has to work out where they are.
    const still = pieces.current
    still.updateMatrixWorld = () => {}
    return () => {
      Reflect.deleteProperty(still, 'updateMatrixWorld')
      for (const whole of made) {
        whole.removeFromParent()
        whole.geometry.dispose()
        whole.material.dispose()
      }
      for (const meshes of kinds.values())
        meshes.forEach((mesh) => (mesh.visible = true))
    }
  }, [])
  return (
    <>
      <group ref={pieces}>{children}</group>
      <group ref={joined} />
    </>
  )
}
