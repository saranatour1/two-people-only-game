import { Block } from '../../world/parts'
import { sign } from '../../world/textures'

/** Four pages, two signatures, and one stamp too few. */
export default function Envelope() {
  return (
    <group position={[0, 0.12, 0]} rotation={[-0.25, 0, 0]}>
      <Block
        at={[0, 0, 0]}
        size={[0.42, 0.28, 0.022]}
        color="#d9b77d"
        rough={0.95}
        round={0.006}
      />
      <mesh position={[0, -0.02, 0.0125]}>
        <planeGeometry args={[0.24, 0.06]} />
        <meshStandardMaterial map={sign('Finanzamt')} roughness={0.9} />
      </mesh>
      <Block
        at={[0.16, 0.09, 0.012]}
        size={[0.045, 0.055, 0.004]}
        color="#b3423a"
        round={0.001}
      />
    </group>
  )
}
