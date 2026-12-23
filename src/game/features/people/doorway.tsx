import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import type { Look } from '../../../../convex/lib/look'
import { Block } from '../../world/parts'
import { Person } from '../../world/person'
import { PetBody } from '../../world/pet-body'
import { sign } from '../../world/textures'
import { Bubble } from './bubble'
import type { Speech } from './folk'
import { useGesture } from './gesture'
import { DOORWAY, HER } from './grandma'

const FRAME = '#f1efe8'

/** Grandma in her front door. She heard you coming. */
export default function Doorway({
  look,
  name,
  speech,
  pet,
}: {
  look: Look
  name: string
  speech: Speech | null
  /** The look of the pet she is minding. */
  pet: string | null
}) {
  const gesture = useGesture(speech)
  const doing = useRef<ReturnType<typeof gesture>>(null)
  useFrame((_, delta) => {
    doing.current = gesture(Math.min(delta, 0.1))
  })
  return (
    <>
      <group
        position={[DOORWAY.x, 0, DOORWAY.z]}
        rotation={[0, Math.PI / 2, 0]}
      >
        {/* Her hallway, as far as anyone has ever seen it. */}
        <mesh position={[0, 1.02, 0.012]}>
          <planeGeometry args={[0.92, 2.04]} />
          <meshStandardMaterial
            color="#6b4a35"
            roughness={1}
            emissive="#ffb765"
            emissiveIntensity={0.16}
          />
        </mesh>
        {[-0.5, 0.5].map((edge) => (
          <Block
            key={edge}
            at={[edge, 1.05, 0.03]}
            size={[0.09, 2.12, 0.1]}
            color={FRAME}
            rough={0.45}
          />
        ))}
        <Block
          at={[0, 2.12, 0.03]}
          size={[1.09, 0.09, 0.1]}
          color={FRAME}
          rough={0.45}
        />
        <mesh position={[0, 2.32, 0.03]}>
          <planeGeometry args={[0.8, 0.2]} />
          <meshStandardMaterial map={sign(name)} />
        </mesh>
        <Block
          at={[0, 0.012, 0.75]}
          size={[0.78, 0.02, 0.46]}
          color="#7a3b4a"
          scan="teddy"
          round={0.006}
        />
      </group>
      <Person
        look={look}
        motion={() => ({
          ...HER,
          speed: 0,
          crouching: false,
          doing: doing.current,
        })}
        carrying={null}
      />
      {speech && (
        <group position={[HER.x + 1.7, 0, HER.z]}>
          <Bubble speech={speech} y={1.6} />
        </group>
      )}
      <Suspense>
        {pet && (
          <PetBody
            look={pet}
            motion={() => ({
              x: -4.2,
              z: 0.42,
              turn: 0.9,
              speed: 0,
              does: ['Eat', 'Idle'],
              feels: 'glad',
            })}
          />
        )}
      </Suspense>
    </>
  )
}
