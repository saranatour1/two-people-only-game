import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { faceHeight } from '../../world/person'
import { walker } from '../../world/walker'

type Mouth = { x: number; y: number; z: number; turn: number }

/** How far they are below the eyes. */
const LIPS_BELOW_EYES_M = 0.09
const EVERY = 3.4
const LASTS = 1.5
/** Each a bit behind the one before. */
const PUFFS = [0, 0.12, 0.26]

/** Everybody who is up, in a room that is far too cold. */
export default function Cold({
  you,
  partner,
}: {
  you: Look | null
  partner: {
    look: Look
    spot: { x: number; z: number; turn: number }
  } | null
}) {
  return (
    <>
      {you && (
        <Breath
          mouth={() => ({ ...walker, y: faceHeight(you) - LIPS_BELOW_EYES_M })}
        />
      )}
      {partner && (
        <Breath
          mouth={() => ({
            ...partner.spot,
            y: faceHeight(partner.look) - LIPS_BELOW_EYES_M,
          })}
        />
      )}
    </>
  )
}

/** What you see of somebody's breath. */
function Breath({ mouth }: { mouth: () => Mouth }) {
  const cloud = useRef<Group>(null)
  // So that two people do not breathe together.
  const seconds = useRef(Math.random() * EVERY)
  useFrame((_, delta) => {
    seconds.current += Math.min(delta, 0.1)
    const { x, y, z, turn } = mouth()
    cloud.current?.children.forEach((child, index) => {
      const puff = child as Mesh
      const age = ((seconds.current - PUFFS[index]) % EVERY) / LASTS
      puff.visible = age > 0 && age < 1
      if (!puff.visible) return
      const ahead = 0.22 + age * 0.38 - PUFFS[index] * 0.3
      puff.position.set(
        x + Math.sin(turn) * ahead,
        y + age * 0.1 + index * 0.012,
        z + Math.cos(turn) * ahead,
      )
      puff.scale.setScalar(0.03 + age * 0.1)
      ;(puff.material as MeshBasicMaterial).opacity = 0.5 * (1 - age)
    })
  })
  return (
    <group ref={cloud}>
      {PUFFS.map((after) => (
        <mesh key={after}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
