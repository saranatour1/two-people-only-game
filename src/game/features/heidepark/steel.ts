import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Vector3,
} from 'three'
import type { Material } from 'three'
import type { Builder, Tint, Vec } from '../../outdoors/builder.ts'
import { DOTS_EVERY_M, frameOn } from './course.ts'
import type { Course, Frame } from './course'
import { seededDice } from './layout.ts'

export const GRAIN = 1.2
export type Points = ReadonlyArray<readonly [number, number]>

export const unit = new BoxGeometry(1, 1, 1)
export const UP = new Vector3(0, 1, 0)

export function beams(
  list: ReadonlyArray<readonly [from: Vector3, to: Vector3, thick: number]>,
  material: Material,
) {
  const mesh = new InstancedMesh(unit, material, list.length)
  const [way, side, over] = [new Vector3(), new Vector3(), new Vector3()]
  const [matrix, size, middle] = [new Matrix4(), new Vector3(), new Vector3()]
  const color = new Color()
  list.forEach(([from, to, thick], index) => {
    way.subVectors(to, from)
    const long = way.length()
    way.normalize()
    side.crossVectors(Math.abs(way.y) > 0.98 ? new Vector3(1, 0, 0) : UP, way)
    side.normalize()
    over.crossVectors(way, side)
    matrix
      .makeBasis(side, over, way)
      .scale(size.set(thick, thick, long))
      .setPosition(middle.addVectors(from, to).multiplyScalar(0.5))
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(
      index,
      color.setScalar(0.74 + seededDice(middle.x, middle.z, middle.y) * 0.32),
    )
  })
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

export function swept(
  frameAt: (metres: number) => Frame,
  long: number,
  outlines: ReadonlyArray<{ corners: Points; paint: Tint }>,
  every: number,
) {
  const count = Math.round(long / every)
  const frames = Array.from({ length: count + 1 }, (_, i) =>
    frameAt((i / count) * long),
  )
  const position: Array<number> = []
  const color: Array<number> = []
  const uv: Array<number> = []
  const index: Array<number> = []
  const point = new Vector3()
  for (const { corners, paint } of outlines)
    corners.forEach((from, corner) => {
      const to = corners[(corner + 1) % corners.length]
      const first = position.length / 3
      frames.forEach(({ at, turn }, i) => {
        for (const [end, [x, y]] of [from, to].entries()) {
          point.set(x, y, 0).applyQuaternion(turn).add(at)
          position.push(point.x, point.y, point.z)
          color.push(...paint, 1)
          uv.push((i * every) / GRAIN, end * 0.25)
        }
        if (!i) return
        const b = first + i * 2
        index.push(b - 2, b, b - 1, b - 1, b, b + 1)
      })
    })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 4))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export const box = (x: number, y: number, w: number, h: number): Points => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
]

export const circle = (x: number, y: number, r: number, sides = 6): Points =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / sides
    return [x + Math.sin(angle) * r, y - Math.cos(angle) * r] as const
  })

export type Steel = {
  gauge: number
  spine: number
  rails: Tint
  frame: Tint
  posts: Tint
  every: number
  from: number
}
const RAIL_R = 0.09
const LIT_EVERY_M = 4
const CLEAR = { beside: 3.2, below: 2.4 }

export function steelTrack(
  course: Course,
  steel: Steel,
  built: Builder,
  bulbs: Array<Vec>,
  keepsOff: (at: { x: number; z: number }) => boolean,
) {
  const { gauge, spine, rails, frame, posts, every, from } = steel
  const { long, spots } = course
  const at = (metres: number, into?: Frame) => frameOn(course, metres, into)
  const geometry = swept(
    at,
    long,
    [
      ...[-1, 1].map((side) => ({
        corners: circle(side * gauge, -RAIL_R, RAIL_R),
        paint: rails,
      })),
      { corners: circle(0, -0.62, spine), paint: frame },
    ],
    1,
  )
  const on = ({ at, turn }: Frame, x: number, y: number): Vec => {
    const spot = new Vector3(x, y, 0).applyQuaternion(turn).add(at)
    return [spot.x, spot.y, spot.z]
  }
  for (let s = 0; s < long; s += 1.5) {
    const here = at(s)
    for (const side of [-1, 1])
      built.bar(on(here, side * gauge, -RAIL_R), on(here, 0, -0.6), 0.09, frame)
  }
  for (let s = from; s < long; s += LIT_EVERY_M)
    bulbs.push(on(at(s), 0, -0.62 - spine - 0.06))
  const isClear = (x: number, z: number, high: number, s: number) =>
    !keepsOff({ x, z }) &&
    !spots.some((spot, i) => {
      if (Math.abs(i * DOTS_EVERY_M - s) < 5) return false
      return (
        Math.hypot(spot.x - x, spot.z - z) < CLEAR.beside &&
        spot.y < high + CLEAR.below
      )
    })
  const isClearAt = (at: Vector3, s: number) =>
    !spots.some(
      (spot, i) =>
        Math.abs(i * DOTS_EVERY_M - s) > 6 &&
        spot.distanceTo(at) < CLEAR.beside,
    )
  const post = (x: number, z: number, high: number, wide: number) => {
    built.pipe([x, -0.6, z], [x, high, z], wide, posts, { sides: 8 })
    built.pipe([x, 0, z], [x, 0.3, z], wide + 0.22, posts, { sides: 8 })
  }
  const place = (s: number) => {
    const here = at(s)
    const spinal = on(here, 0, -0.62)
    if (spinal[1] < 0.3) return true
    const up = new Vector3(0, 1, 0).applyQuaternion(here.turn)
    const side = new Vector3(1, 0, 0).applyQuaternion(here.turn).setY(0)
    if (side.lengthSq() < 0.01) return false
    side.normalize()
    const [x, y, z] = spinal
    const wide = 0.2 + Math.min(0.24, y * 0.008)
    if (up.y > 0.55 && isClear(x, z, y, s)) {
      post(x, z, y, wide)
      if (y > 14) {
        for (const way of [-1, 1]) {
          const far = y * 0.16 * way
          const [px, pz] = [x + side.x * far, z + side.z * far]
          const isLegClear = [0, 0.2, 0.4, 0.6, 0.8].every((share) =>
            isClearAt(
              new Vector3(
                px + (x - px) * share,
                y * 0.86 * share,
                pz + (z - pz) * share,
              ),
              s,
            ),
          )
          if (!keepsOff({ x: px, z: pz }) && isLegClear)
            built.pipe([px, -0.4, pz], [x, y * 0.86, z], wide * 0.7, posts)
        }
      }
      return true
    }
    for (const way of [1, -1, 1.5, -1.5, 2, -2]) {
      const reach = 3.4 * way
      const [px, pz] = [x + side.x * reach, z + side.z * reach]
      if (!isClear(px, pz, y + 0.5, s)) continue
      post(px, pz, y + 0.5, wide)
      built.pipe([px, y, pz], [x, y, z], 0.17, posts)
      if (y > 3) built.pipe([px, y - 2, pz], [x, y, z], 0.1, posts)
      return true
    }
    return false
  }
  for (let s = from; s < long - 3; s += every)
    for (const nudge of [0, 1.5, -1.5, 3, -3, 4.5, -4.5])
      if (place(s + nudge)) break
  return geometry
}
