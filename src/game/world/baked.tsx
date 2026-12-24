import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
} from 'three'
import type { Group, Texture, WebGLProgramParametersWithUniforms } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Piece = Mesh<BufferGeometry, MeshStandardMaterial>

const picture = (texture: Texture | null) => texture?.uuid ?? '-'

/**
 * Two materials that differ only in colour, in how they shine and in how they
 * glow can be drawn together: all of that is painted on the corners.
 */
function likeness(material: MeshStandardMaterial) {
  return [
    material.type,
    ...[material.map, material.normalMap, material.roughnessMap].map(picture),
    picture(material.emissiveMap),
    material.transparent ? material.uuid : '',
    material.side,
    material.alphaTest,
  ].join()
}

const white = new Color('#ffffff')

/** From this long on, in metres, it is a floor or a wall. */
const FLOOR_OR_WALL_FROM_M = 6
const isBroad = (piece: BufferGeometry) => {
  piece.computeBoundingSphere()
  return piece.boundingSphere!.radius * 2 > FLOOR_OR_WALL_FROM_M
}

/** Reads how rough, metallic and glowing it is from the corners. */
function paintedOn(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec2 surface;
      attribute vec3 glow;
      varying vec2 vSurface;
      varying vec3 vGlow;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSurface = surface;
      vGlow = glow;`,
    )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec2 vSurface;
      varying vec3 vGlow;`,
    )
    .replace(
      'vec3 totalEmissiveRadiance = emissive;',
      'vec3 totalEmissiveRadiance = vGlow;',
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor *= vSurface.x;`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      metalnessFactor *= vSurface.y;`,
    )
}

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
  const { color, emissive, emissiveIntensity, roughness, metalness } =
    mesh.material
  const paint = (name: string, values: Array<number>) => {
    const all = new Float32Array(count * values.length)
    for (let index = 0; index < count; index++)
      all.set(values, index * values.length)
    flat.setAttribute(name, new BufferAttribute(all, values.length))
  }
  paint('color', color.toArray())
  paint('surface', [roughness, metalness])
  paint('glow', emissive.clone().multiplyScalar(emissiveIntensity).toArray())
  const order = source.index
    ? Array.from({ length: source.index.count }, (_, at) =>
        source.index!.getX(at),
      )
    : Array.from({ length: count }, (_, at) => at)
  flat.setIndex(order)
  return flat.applyMatrix4(toRoom.multiply(mesh.matrixWorld))
}

/** Whether something around it joins it with the rest already. */
const Inside = createContext(false)

/**
 * Furniture that never moves or changes. Hundreds of pieces are joined into
 * one mesh per material, so the graphics card draws the room in a few strokes.
 * What it stands in may move, such as a door with a handle.
 */
export const Baked = ({ children }: { children: ReactNode }) =>
  useContext(Inside) ? (
    children
  ) : (
    <Inside value={true}>
      <Joined>{children}</Joined>
    </Inside>
  )

function Joined({ children }: { children: ReactNode }) {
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
      material.roughness = 1
      material.metalness = 1
      material.onBeforeCompile = paintedOn
      material.customProgramCacheKey = () => 'baked'
      // Otherwise it looks up how to draw each side on every frame.
      material.forceSinglePass = true
      const whole = new Mesh(mergeGeometries(flats), material)
      whole.castShadow = meshes[0].castShadow
      whole.receiveShadow = true
      // Furniture hides much of the floor and the walls. What is hidden before
      // it is drawn costs next to nothing.
      if (!material.transparent && flats.some(isBroad)) whole.renderOrder = 1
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
