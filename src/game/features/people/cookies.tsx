import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { Infer } from 'convex/values'
import type { crumbsValidator } from '../../../../convex/lib/cookies'
import { Ball, Block, Rod } from '../../world/parts'
import { STOOL } from './stool'

const BAKED = '#c98a45'
const CHOCOLATE = '#4a2a1a'
const CHINA = '#f4f1ea'
const BLUE = '#3f6fa8'

/** Where the eleven of them lie on the plate: around, and up. */
const PILE = Array.from({ length: 11 }, (_, index) => {
  const layer = index < 6 ? 0 : index < 10 ? 1 : 2
  const [first, many, out] = [
    [0, 6, 0.088],
    [6, 4, 0.055],
    [10, 1, 0],
  ][layer]
  const angle = ((index - first) / many) * Math.PI * 2 + layer * 0.5
  return {
    x: Math.sin(angle) * out,
    y: 0.03 + layer * 0.02,
    z: Math.cos(angle) * out,
  }
})

function Cookie({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <Rod
        at={[0, 0, 0]}
        radius={0.044}
        top={0.038}
        height={0.018}
        color={BAKED}
        rough={0.9}
      />
      {[0.4, 2.5, 4.6].map((angle) => (
        <Ball
          key={angle}
          at={[Math.sin(angle) * 0.022, 0.009, Math.cos(angle) * 0.022]}
          size={0.007}
          color={CHOCOLATE}
          rough={0.5}
        />
      ))}
    </group>
  )
}

/** The good plate, with all of them on it. */
export const Plate = () => (
  <>
    <Rod
      at={[0, 0.008, 0]}
      radius={0.09}
      top={0.15}
      height={0.016}
      color={BLUE}
      rough={0.2}
    />
    <Rod
      at={[0, 0.017, 0]}
      radius={0.135}
      top={0.14}
      height={0.004}
      color={CHINA}
      rough={0.2}
    />
    {PILE.map((at, index) => (
      <Cookie key={index} {...at} />
    ))}
  </>
)

/** Beside her door, not far from the sign that asks for quiet. */
export const Stool = ({ full }: { full: boolean }) => (
  <group position={[STOOL.x, 0, STOOL.z]}>
    <Rod
      at={[0, STOOL.height - 0.02, 0]}
      radius={0.18}
      height={0.04}
      color="#a5673a"
      rough={0.6}
    />
    {[0.8, 2.4, 3.9, 5.5].map((angle) => (
      <Rod
        key={angle}
        at={[
          Math.sin(angle) * 0.12,
          STOOL.height / 2 - 0.02,
          Math.cos(angle) * 0.12,
        ]}
        radius={0.016}
        height={STOOL.height - 0.04}
        color="#8a5430"
        rough={0.6}
      />
    ))}
    {full && (
      <group position={[0, STOOL.height, 0]}>
        <Plate />
      </group>
    )}
  </group>
)

/** The same mess every time, so that both players see the same one. */
const spread = (index: number, far: number) => {
  const angle = index * 2.4
  const out = far * Math.sqrt((index + 0.5) / 30)
  return { x: Math.sin(angle) * out, z: Math.cos(angle) * out, angle }
}

/** What is left of both. */
export const Crumbs = ({ x, z }: Infer<typeof crumbsValidator>) => (
  <group position={[x, 0, z]}>
    {Array.from({ length: 30 }, (_, index) => {
      const { x, z, angle } = spread(index, 0.5)
      const isChina = index % 4 === 0
      const size = isChina ? 0.07 : 0.03 + (index % 3) * 0.012
      return (
        <Block
          key={index}
          at={[x, 0.012, z]}
          size={[size, isChina ? 0.008 : 0.014, size * 0.7]}
          turn={angle}
          color={isChina ? (index % 8 ? BLUE : CHINA) : BAKED}
          rough={isChina ? 0.2 : 0.95}
          round={0.003}
        />
      )
    })}
  </group>
)

/** The color she turns, and where steam comes out, in metres above her eyes. */
export const MAD_SKIN = 'coral' as const
export const STEAM_OVER = 0.06

const PUFFS = [0, 1, 2, 3, 4, 5]
/** Seconds a puff takes to go up, and how far it gets, in metres. */
const STEAM_PUFF = { takes: 0.9, up: 0.42, out: 0.24 }

/** Steam, out of both ears. Goes where the head is, `y` metres up. */
export function Steam({ y }: { y: number }) {
  const puffs = useRef<Group>(null)
  useFrame(({ clock }) => {
    puffs.current?.children.forEach((puff, index) => {
      const age =
        (clock.elapsedTime / STEAM_PUFF.takes + index / PUFFS.length) % 1
      const side = index % 2 ? 1 : -1
      puff.position.set(
        side * (0.2 + age * STEAM_PUFF.out),
        age * STEAM_PUFF.up,
        0,
      )
      puff.scale.setScalar(Math.sin(age * Math.PI) * 0.075 + 0.001)
    })
  })
  return (
    <group ref={puffs} position={[0, y, 0]}>
      {PUFFS.map((index) => (
        <mesh key={index}>
          <sphereGeometry args={[1, 12, 9]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.75}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}
