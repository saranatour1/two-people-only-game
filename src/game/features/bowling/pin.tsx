import { useMemo } from 'react'
import { LatheGeometry, Vector2 } from 'three'

const OUTLINE = [
  [0, 0],
  [0.026, 0],
  [0.05, 0.05],
  [0.06, 0.114],
  [0.053, 0.17],
  [0.034, 0.225],
  [0.024, 0.262],
  [0.026, 0.295],
  [0.033, 0.335],
  [0.027, 0.367],
  [0, 0.38],
] as const
const RED_RINGS = [0.238, 0.262]

let shape: LatheGeometry | undefined
const pinShape = () =>
  (shape ??= new LatheGeometry(
    OUTLINE.map(([x, y]) => new Vector2(x, y)),
    18,
  ))

export function Pin() {
  const geometry = useMemo(pinShape, [])
  return (
    <group>
      <mesh geometry={geometry} dispose={null} castShadow receiveShadow>
        <meshStandardMaterial color="#f6f1e4" roughness={0.28} />
      </mesh>
      {RED_RINGS.map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.0275, 0.0285, 0.011, 18, 1, true]} />
          <meshStandardMaterial color="#b8402f" roughness={0.4} />
        </mesh>
      ))}
    </group>
  )
}
