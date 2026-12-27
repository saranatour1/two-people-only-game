import type { Texture } from 'three'
import { ALLEY_NAME } from '../../../../convex/lib/bowling'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { ENTRANCE } from './places'
import { Pin } from './pin'

const FRAME = '#2b2430'
const NIGHT = '#3a2350'

const Lit = ({ map }: { map: Texture }) => (
  <meshStandardMaterial
    map={map}
    emissive="#ffffff"
    emissiveMap={map}
    emissiveIntensity={0.6}
    roughness={0.5}
  />
)

export default function BowlingDoor() {
  return (
    <group
      position={[ENTRANCE.x, 0, ENTRANCE.z]}
      rotation={[0, ENTRANCE.turn, 0]}
    >
      <Baked>
        <Block at={[0, 1.25, 0.06]} size={[2.5, 2.5, 0.16]} color={FRAME} />
        {[-0.57, 0.57].map((x) => (
          <Block
            key={x}
            at={[x, 1.2, 0.13]}
            size={[1.04, 2.2, 0.06]}
            color="#7f9aa1"
            rough={0.12}
            metal={0.3}
          />
        ))}
        {[-0.12, 0.12].map((x) => (
          <Rod
            key={x}
            at={[x, 1.15, 0.22]}
            radius={0.018}
            height={0.7}
            color="#c9cecf"
            metal={0.8}
          />
        ))}
        <Block at={[0, 2.64, 0.5]} size={[3.4, 0.12, 1]} color={FRAME} />
        <Block
          at={[0, 3.4, 0.14]}
          size={[5.4, 1.3, 0.16]}
          color={NIGHT}
          rough={0.5}
          glow={0.6}
        />
        <mesh position={[-0.55, 3.62, 0.23]}>
          <planeGeometry args={[3, 0.75]} />
          <Lit map={sign(ALLEY_NAME, '#ffd76a', NIGHT)} />
        </mesh>
        <mesh position={[-0.55, 3.04, 0.23]}>
          <planeGeometry args={[1.8, 0.45]} />
          <Lit map={sign('Bowling', '#ffffff', NIGHT)} />
        </mesh>
        <group position={[1.75, 2.86, 0.3]} scale={3.1}>
          <Pin />
        </group>
        <Ball at={[2.25, 3.08, 0.38]} size={0.27} color="#b8402f" rough={0.2} />
      </Baked>
    </group>
  )
}
