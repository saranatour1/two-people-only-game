import { useMemo } from 'react'
import type { Mesh } from 'three'
import { Ball, Block, Rod } from '../../world/parts'
import { castShadows, useModel } from '../../world/real'

/** The one from the sofa. Lies flat on its own origin. */
export function Pillow() {
  const { scene } = useModel('pillows')
  const pillow = useMemo(() => {
    const one = castShadows(scene.clone()).getObjectByProperty(
      'type',
      'Mesh',
    ) as Mesh
    // The model is two pillows, one after the other.
    one.geometry = one.geometry.clone()
    one.geometry.setDrawRange(0, FIRST_PILLOW_CORNERS)
    one.position.set(-0.45, 0.25, -0.08)
    one.rotation.set(0, 0, 0)
    one.scale.setScalar(1)
    return one
  }, [scene])
  return (
    <group position={[0, 0.09, 0]} scale={0.37}>
      <primitive object={pillow} />
    </group>
  )
}
/** How many corners the first one has in `pillows.glb`. */
const FIRST_PILLOW_CORNERS = 8550

const STEMS = [
  { x: 0, z: 0, y: 0.47, color: '#d8402f' },
  { x: 0.08, z: 0.04, y: 0.43, color: '#f0b33a' },
  { x: -0.08, z: 0.03, y: 0.44, color: '#e77f9b' },
  { x: 0.03, z: -0.08, y: 0.45, color: '#f4efe6' },
  { x: -0.04, z: 0.09, y: 0.4, color: '#d8402f' },
  { x: -0.07, z: -0.06, y: 0.41, color: '#f0b33a' },
  { x: 0.08, z: -0.03, y: 0.39, color: '#e77f9b' },
] as const
const PETALS = [0, 1, 2, 3, 4, 5].map((index) => (index * Math.PI) / 3)

/** Seven flowers and their stems. The stems start at the origin. */
function Stems() {
  return STEMS.map(({ x, z, y, color }) => (
    <group key={`${x}${z}`}>
      <group rotation={[z * 1.6, 0, -x * 1.6]}>
        <Rod
          at={[x * 0.4, y / 2, z * 0.4]}
          radius={0.004}
          height={y}
          sides={6}
          color="#4f7a3a"
        />
      </group>
      <group position={[x * 1.35, y, z * 1.35]} rotation={[z * 5, 0, -x * 5]}>
        <Ball at={[0, 0.012, 0]} size={0.014} color="#8a5a1e" />
        {PETALS.map((turn) => (
          <group key={turn} rotation={[0, turn, 0]}>
            <Ball
              at={[0.028, 0.008, 0]}
              size={[0.026, 0.008, 0.017]}
              color={color}
              rough={0.8}
            />
          </group>
        ))}
      </group>
      <Ball
        at={[x * 0.9, y * 0.68, z * 0.9]}
        size={[0.03, 0.012, 0.016]}
        color="#5d8a44"
      />
    </group>
  ))
}

export function Bouquet() {
  return (
    <group rotation={[0.25, 0, 0]}>
      <Stems />
      {/* Brown paper, wound around once. */}
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.115, 0.035, 0.3, 24, 1, true]} />
        <meshStandardMaterial color="#c9a67a" roughness={0.9} side={2} />
      </mesh>
      <Rod
        at={[0, 0.1, 0]}
        radius={0.06}
        top={0.066}
        height={0.02}
        color="#b3372b"
      />
    </group>
  )
}

export function Vase() {
  return (
    <group>
      <Rod
        at={[0, 0.09, 0]}
        radius={0.045}
        top={0.06}
        height={0.18}
        color="#3f6f78"
        rough={0.25}
      />
      <group position={[0, 0.02, 0]} scale={0.85}>
        <Stems />
      </group>
    </group>
  )
}

const PRALINES = [-0.09, -0.03, 0.03, 0.09].flatMap((x) =>
  [-0.05, 0, 0.05].map((z) => ({ x, z })),
)

export function Chocolates() {
  return (
    <group position={[0, 0.06, 0]}>
      <Block
        at={[0, 0.02, 0]}
        size={[0.27, 0.04, 0.19]}
        color="#7d1f2a"
        rough={0.35}
        round={0.006}
      />
      <Block
        at={[0, 0.041, 0]}
        size={[0.245, 0.004, 0.165]}
        color="#d9b45c"
        rough={0.4}
        metal={0.5}
        round={0.001}
      />
      {PRALINES.map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[x, 0.05, z]}
          size={[0.02, 0.014, 0.018]}
          color={index % 3 ? '#4a2817' : '#ead9bd'}
          rough={0.4}
        />
      ))}
    </group>
  )
}

/** A front door like the one in the flat, with its hinge at the origin. */
export function DoorLeaf() {
  return (
    <group>
      <Block
        at={[0, 1.03, -0.46]}
        size={[0.05, 2.03, 0.9]}
        color="#efede6"
        rough={0.45}
        round={0.008}
      />
      <Rod
        at={[0.09, 1.1, -0.76]}
        radius={0.011}
        height={0.13}
        rotation={[Math.PI / 2, 0, 0]}
        color="#b9bdbd"
        metal={0.8}
        rough={0.3}
      />
    </group>
  )
}
