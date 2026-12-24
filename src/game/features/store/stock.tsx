import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Object3D,
  SphereGeometry,
} from 'three'
import type { BufferGeometry, InstancedMesh } from 'three'

type Shape = 'box' | 'jar' | 'ball'
/** One thing on a shelf, standing on `at`. */
export type Ware = {
  shape: Shape
  at: [number, number, number]
  size: [number, number, number]
  color: string
  turn?: number
}

const SHAPES: Record<Shape, () => BufferGeometry> = {
  box: () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  jar: () => new CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0),
  ball: () => new SphereGeometry(0.5, 12, 9).translate(0, 0.5, 0),
}
const KINDS = Object.keys(SHAPES) as Array<Shape>

/** The same "random" numbers on both screens, so you see the same shelves. */
export function seededDice(seed: number) {
  let state = seed * 7919 + 17
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** Hundreds of things, drawn in three strokes. */
export const Stock = ({
  wares,
  lit = false,
}: {
  wares: ReadonlyArray<Ware>
  /** Behind glass, with a light of its own. */
  lit?: boolean
}) =>
  KINDS.map((shape) => {
    const these = wares.filter((ware) => ware.shape === shape)
    return (
      these.length > 0 && (
        <OfOneShape key={shape} shape={shape} wares={these} lit={lit} />
      )
    )
  })

function OfOneShape({
  shape,
  wares,
  lit,
}: {
  shape: Shape
  wares: ReadonlyArray<Ware>
  lit: boolean
}) {
  const mesh = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => SHAPES[shape](), [shape])
  useLayoutEffect(() => {
    if (!mesh.current) return
    const put = new Object3D()
    const paint = new Color()
    wares.forEach(({ at, size, color, turn = 0 }, index) => {
      put.position.set(...at)
      put.scale.set(...size)
      put.rotation.set(0, turn, 0)
      put.updateMatrix()
      mesh.current!.setMatrixAt(index, put.matrix)
      mesh.current!.setColorAt(index, paint.set(color))
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [wares])
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, wares.length]}
      receiveShadow
    >
      {lit ? (
        <meshBasicMaterial />
      ) : (
        <meshStandardMaterial roughness={shape === 'jar' ? 0.35 : 0.65} />
      )}
    </instancedMesh>
  )
}

/** A shelf full of runs of the same thing, the way a shop fills it. */
export function rows({
  seed,
  from,
  to,
  levels,
  z,
  deep = 2,
  shape,
  size: [width, height, depth],
  colors,
}: {
  seed: number
  from: number
  to: number
  levels: ReadonlyArray<number>
  z: number
  deep?: number
  shape: Shape
  size: [number, number, number]
  colors: ReadonlyArray<string>
}): Array<Ware> {
  const random = seededDice(seed)
  const wares: Array<Ware> = []
  for (const y of levels) {
    let left = 0
    let color = colors[0]
    let tall = height
    for (let x = from + width / 2; x <= to - width / 2; x += width * 1.08) {
      if (left-- <= 0) {
        left = 2 + Math.floor(random() * 4)
        color = colors[Math.floor(random() * colors.length)]
        tall = height * (0.82 + random() * 0.3)
      }
      // Someone has taken one here and there.
      const gone = random() < 0.08 ? 1 : 0
      for (let row = gone; row < deep; row++)
        wares.push({
          shape,
          at: [x, y, z - row * depth * 1.08],
          size: [width, tall, depth],
          color,
        })
    }
  }
  return wares
}
