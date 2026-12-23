import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import { Held } from './items'
import { Ball, Block, Rod } from './parts'

const OUTFITS = [
  { top: '#1f6f73', legs: '#2d3a4d', hair: '#4a2f20', skin: '#e2b08c' },
  { top: '#c2683c', legs: '#4b4a45', hair: '#c79a4f', skin: '#c98f68' },
] as const

type Motion = { x: number; z: number; turn: number; walking: boolean }

/** A person about 1.7 m tall. `motion` is read on every frame. */
export function Person({
  outfit,
  motion,
  carrying,
}: {
  outfit: 0 | 1
  motion: () => Motion
  carrying: string | null
}) {
  const root = useRef<Group>(null)
  const legs = useRef<Array<Group | null>>([])
  const arms = useRef<Array<Group | null>>([])
  const stride = useRef(0)
  const { top, legs: trousers, hair, skin } = OUTFITS[outfit]

  useFrame((_, delta) => {
    if (!root.current) return
    const { x, z, turn, walking } = motion()
    const seconds = Math.min(delta, 0.1)
    stride.current += walking ? seconds * 9 : 0
    root.current.position.set(
      x,
      walking ? Math.abs(Math.sin(stride.current)) * 0.03 : 0,
      z,
    )
    // The short way round, so nobody spins when they turn past north.
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, seconds * 12)

    const swing = walking ? Math.sin(stride.current) * 0.6 : 0
    ;[swing, -swing].forEach((angle, side) => {
      const leg = legs.current[side]
      const arm = arms.current[side]
      if (leg)
        leg.rotation.x = MathUtils.damp(leg.rotation.x, angle, 14, seconds)
      if (arm)
        arm.rotation.x = MathUtils.damp(
          arm.rotation.x,
          carrying ? -1.15 : -angle * 0.8,
          14,
          seconds,
        )
    })
  })

  return (
    <group ref={root}>
      {[-0.1, 0.1].map((x, side) => (
        <group
          key={x}
          ref={(leg) => {
            legs.current[side] = leg
          }}
          position={[x, 0.82, 0]}
        >
          <Rod
            at={[0, -0.37, 0]}
            radius={0.065}
            top={0.085}
            height={0.72}
            color={trousers}
            rough={0.9}
          />
          <Block
            at={[0, -0.77, 0.05]}
            size={[0.12, 0.09, 0.27]}
            color="#efe9dd"
            round={0.04}
          />
        </group>
      ))}
      <mesh position={[0, 1.1, 0]} scale={[1, 1, 0.68]} castShadow>
        <capsuleGeometry args={[0.2, 0.36, 8, 20]} />
        <meshStandardMaterial color={top} roughness={0.95} />
      </mesh>
      {[-0.25, 0.25].map((x, side) => (
        <group
          key={x}
          ref={(arm) => {
            arms.current[side] = arm
          }}
          position={[x, 1.34, 0]}
          rotation={[0, 0, x > 0 ? 0.08 : -0.08]}
        >
          <Rod
            at={[0, -0.24, 0]}
            radius={0.05}
            top={0.065}
            height={0.5}
            color={top}
            rough={0.95}
          />
          <Ball at={[0, -0.53, 0]} size={0.058} color={skin} />
        </group>
      ))}
      <Rod at={[0, 1.44, 0]} radius={0.06} height={0.12} color={skin} />
      <Ball at={[0, 1.6, 0]} size={[0.135, 0.16, 0.145]} color={skin} />
      <Ball
        at={[0, 1.655, -0.03]}
        size={[0.152, 0.14, 0.15]}
        color={hair}
        rough={0.95}
      />
      {outfit === 1 && (
        <Ball at={[0, 1.7, -0.19]} size={0.07} color={hair} rough={0.95} />
      )}
      {[-0.05, 0.05].map((x) => (
        <Ball key={x} at={[x, 1.6, 0.137]} size={0.014} color="#1d1a18" />
      ))}
      {carrying && (
        <group position={[0, 1.02, 0.42]}>
          <Held itemId={carrying} />
        </group>
      )}
    </group>
  )
}
