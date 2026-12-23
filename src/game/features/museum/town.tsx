import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { ENTRANCE } from './places'

const FRAME = '#efe6d2'
const LEAF = '#7a3b2c'
const BRASS = '#c9a24a'

/** The way into the Spielmuseum, on the long green wall. */
export default function MuseumDoor() {
  const map = sign('Eingang', '#3a2c22', '#f0c23c')
  return (
    <group
      position={[ENTRANCE.x, 0, ENTRANCE.z]}
      rotation={[0, ENTRANCE.turn, 0]}
    >
      <Block at={[0, 1.24, 0.05]} size={[2, 2.48, 0.14]} color={FRAME} />
      <Block at={[0, 0.07, 0.55]} size={[2.3, 0.14, 1]} color="#a9a59a" />
      {[-0.44, 0.44].map((x) => (
        <group key={x}>
          <Block at={[x, 1.2, 0.13]} size={[0.84, 2.1, 0.06]} color={LEAF} />
          <Block
            at={[x, 1.6, 0.165]}
            size={[0.56, 1, 0.02]}
            color="#7f9aa1"
            rough={0.12}
            metal={0.3}
          />
          <Block
            at={[x, 0.55, 0.165]}
            size={[0.56, 0.6, 0.02]}
            color="#8d4938"
          />
          <Rod
            at={[x * 0.2, 1.1, 0.22]}
            radius={0.02}
            height={0.42}
            color={BRASS}
            metal={0.8}
            rough={0.3}
          />
        </group>
      ))}
      {/* Lantern light on the sign, so that it can be read in the shade. */}
      <Block at={[0, 2.78, 0.12]} size={[2.1, 0.5, 0.08]} color={FRAME} />
      <mesh position={[0, 2.78, 0.165]}>
        <planeGeometry args={[1.84, 0.46]} />
        <meshStandardMaterial
          map={map}
          emissive="#ffffff"
          emissiveMap={map}
          emissiveIntensity={0.35}
          roughness={0.6}
        />
      </mesh>
      {/* Two giant skittles hold the door open for anyone who is shy. */}
      {[-1.32, 1.32].map((x) => (
        <group key={x} position={[x, 0, 0.55]}>
          <Rod
            at={[0, 0.36, 0]}
            radius={0.2}
            top={0.11}
            height={0.72}
            color={x < 0 ? '#b8402f' : '#2f5d7c'}
          />
          <Rod at={[0, 0.74, 0]} radius={0.12} height={0.05} color={FRAME} />
          <Ball at={[0, 0.88, 0]} size={0.145} color="#f2dcc2" />
          <Rod
            at={[0, 1.04, 0]}
            radius={0.11}
            top={0.02}
            height={0.16}
            color={x < 0 ? '#b8402f' : '#2f5d7c'}
          />
        </group>
      ))}
    </group>
  )
}
