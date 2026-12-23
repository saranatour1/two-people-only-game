import type { Texture } from 'three'
import { DOCTOR, PRACTICE } from '../../../../convex/lib/insurance'
import { Block } from '../../world/parts'
import { sign } from '../../world/textures'

/** Readable in the shade of the trees. */
const Lit = ({ map }: { map: Texture }) => (
  <meshStandardMaterial
    map={map}
    emissive="#ffffff"
    emissiveMap={map}
    emissiveIntensity={0.45}
    roughness={0.5}
  />
)

/** Dr. Husten's practice, in the plainest house of the street. */
export default function Practice() {
  return (
    <group
      position={[PRACTICE.x, 0, PRACTICE.z]}
      rotation={[0, PRACTICE.turn, 0]}
    >
      <Block at={[0, 2.95, 0.12]} size={[3, 0.76, 0.12]} color="#ffffff" />
      <mesh position={[0, 2.95, 0.19]}>
        <planeGeometry args={[2.8, 0.7]} />
        <Lit map={sign(DOCTOR, '#1f5f58', '#ffffff')} />
      </mesh>
      {/* A green cross that sticks out, to be seen from down the street. */}
      <group position={[2.05, 3, 0.5]}>
        <Block at={[0, 0, -0.25]} size={[0.05, 0.05, 0.5]} color="#5d6667" />
        <Block
          at={[0, 0, 0.2]}
          size={[0.1, 0.62, 0.22]}
          color="#2f9e76"
          glow={0.5}
        />
        <Block
          at={[0, 0, 0.2]}
          size={[0.1, 0.22, 0.62]}
          color="#2f9e76"
          glow={0.5}
        />
      </group>
      {/* The opening hours, and what is left of them. */}
      <Block at={[1.05, 1.5, 0.09]} size={[0.62, 0.78, 0.04]} color="#f4f1ea" />
      {['Mo 8–8:30', 'Di nie', 'Mi zu', 'Do Fax'].map((line, index) => (
        <mesh key={line} position={[1.05, 1.77 - index * 0.17, 0.115]}>
          <planeGeometry args={[0.56, 0.14]} />
          <meshStandardMaterial map={sign(line, '#333333', '#f4f1ea')} />
        </mesh>
      ))}
    </group>
  )
}
