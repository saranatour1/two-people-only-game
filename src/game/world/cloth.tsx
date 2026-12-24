import { useMemo } from 'react'
import { BoxGeometry, MathUtils, Vector3 } from 'three'
import { Scanned } from './real'

/** Folds that never repeat, from a few waves at odd angles. */
function crease(x: number, z: number, seed: number) {
  return (
    Math.sin(x * 9 + z * 4 + seed) * 0.4 +
    Math.sin(x * 5 - z * 13 + seed * 2.3) * 0.35 +
    Math.sin(x * 23 + z * 17 + seed * 1.7) * 0.16 +
    Math.sin(z * 31 - x * 11 + seed) * 0.09
  )
}

/** How far apart its corners are, in metres: close enough for every fold. */
const CORNERS_APART_M = 0.045
const stitches = (length: number) =>
  MathUtils.clamp(Math.ceil(length / CORNERS_APART_M), 8, 32)

/** Bedding: plump in the middle, thin at the seams, and never quite flat. */
export function Cloth({
  at,
  size: [width, height, depth],
  color,
  seed = 1,
  creases = 0.014,
  tilt = 0,
}: {
  at: [number, number, number]
  size: [number, number, number]
  color: string
  seed?: number
  creases?: number
  tilt?: number
}) {
  const geometry = useMemo(() => {
    const box = new BoxGeometry(
      width,
      height,
      depth,
      stitches(width),
      4,
      stitches(depth),
    )
    const { position, uv } = box.attributes
    const point = new Vector3()
    for (let index = 0; index < position.count; index++) {
      point.fromBufferAttribute(position, index)
      const { x, y, z } = point
      const edge = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z))
      const plump = Math.sqrt(MathUtils.clamp(edge / 0.13, 0.03, 1))
      const fold = y > 0 ? crease(x, z, seed) * creases * plump : 0
      position.setXYZ(
        index,
        x + crease(z, y, seed) * 0.008,
        y * plump + fold,
        z + crease(y, x, seed) * 0.008,
      )
      uv.setXY(index, x + y, z + y)
    }
    box.computeVertexNormals()
    return box
  }, [width, height, depth, seed, creases])
  return (
    <mesh
      geometry={geometry}
      position={at}
      rotation={[tilt, 0, 0]}
      castShadow
      receiveShadow
    >
      <Scanned scan="linen" color={color} />
    </mesh>
  )
}
