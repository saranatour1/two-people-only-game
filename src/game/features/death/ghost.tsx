import { useMemo } from 'react'
import { BufferAttribute, DoubleSide, LatheGeometry, Vector2 } from 'three'

/** From the hem to the top of the head: half its width, and its height. */
const SHAPE = [
  [0.4, 0],
  [0.36, 0.3],
  [0.31, 0.65],
  [0.27, 0.95],
  [0.24, 1.15],
  [0.2, 1.32],
  [0.13, 1.44],
  [0.05, 1.49],
  [0, 1.5],
].map(([x, y]) => new Vector2(x, y))
const SIDES = 48

/** What is left of someone, under the sheet everybody gets. */
export function Ghost() {
  const sheet = useMemo(() => {
    const cloth = new LatheGeometry(SHAPE, SIDES)
    const at = cloth.attributes.position as BufferAttribute
    for (let index = 0; index < at.count; index++) {
      const [x, y, z] = [at.getX(index), at.getY(index), at.getZ(index)]
      const angle = Math.atan2(z, x)
      // Deep folds at the hem, and none over the head.
      const loose = Math.max(0, 1 - y / 1.2)
      const fold = 1 + Math.sin(angle * 9) * 0.13 * loose
      const hem = y === 0 ? Math.sin(angle * 9) * 0.05 : 0
      at.setXYZ(index, x * fold, y + hem, z * fold)
    }
    cloth.computeVertexNormals()
    return cloth
  }, [])
  return (
    <group>
      <mesh geometry={sheet}>
        <meshStandardMaterial
          color="#f6f6f1"
          roughness={0.9}
          emissive="#b9cfe8"
          emissiveIntensity={0.18}
          transparent
          opacity={0.93}
          side={DoubleSide}
        />
      </mesh>
      {[-0.085, 0.085].map((x) => (
        <mesh key={x} position={[x, 1.24, 0.215]} scale={[0.036, 0.055, 0.02]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color="#17191b" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}
