import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { Block, Rod } from '../../world/parts'
import { Person, faceHeight } from '../../world/person'
import { PetBody } from '../../world/pet-body'
import { sign } from '../../world/textures'
import { Bubble } from './bubble'
import { MAD_SKIN, STEAM_OVER, Steam } from './cookies'
import type { Speech } from './folk'
import { useGesture } from './gesture'
import { DOORWAY, HER } from './grandma'

const FRAME = '#f1efe8'

/** How narrow the door gets when it swings into her hallway. */
const DOOR_AJAR_WIDTH = 0.07

/** Grandma's front door, with her in it once somebody rang. */
export default function Doorway({
  look,
  name,
  isMad,
  isOpen,
  isHome,
  speech,
  pet,
}: {
  look: Look
  name: string
  /** Somebody broke her cookies. */
  isMad: boolean
  isOpen: boolean
  isHome: boolean
  speech: Speech | null
  /** The look of the pet she is minding. */
  pet: string | null
}) {
  const gesture = useGesture(speech)
  const doing = useRef<ReturnType<typeof gesture>>(null)
  const leaf = useRef<Group>(null)
  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    doing.current = gesture(seconds)
    // There is only a picture of a hallway behind it, so it gets narrower.
    if (leaf.current)
      leaf.current.scale.x = MathUtils.damp(
        leaf.current.scale.x,
        isOpen ? DOOR_AJAR_WIDTH : 1,
        7,
        seconds,
      )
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
        <group ref={leaf} position={[-0.46, 0, 0.035]}>
          <Block
            at={[0.46, 1.02, 0]}
            size={[0.92, 2.04, 0.03]}
            color="#7d4f3a"
            rough={0.45}
            round={0.008}
          />
          <Rod
            at={[0.82, 1.05, 0.04]}
            radius={0.03}
            height={0.05}
            rotation={[Math.PI / 2, 0, 0]}
            color="#c2a25a"
            metal={0.85}
            rough={0.3}
          />
          {/* The best-used peephole in Lower Saxony. */}
          <Rod
            at={[0.46, 1.5, 0.02]}
            radius={0.02}
            height={0.02}
            rotation={[Math.PI / 2, 0, 0]}
            color="#c2a25a"
            metal={0.85}
            rough={0.3}
          />
        </group>
        {/* Light under the door: someone is in. */}
        <mesh position={[0, 0.013, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.86, 0.26]} />
          <meshBasicMaterial
            color="#ffd48a"
            transparent
            opacity={isHome ? 0.85 : 0}
            toneMapped={false}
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
      <Suspense>
        {isOpen && (
          <Person
            look={isMad ? { ...look, skin: MAD_SKIN } : look}
            motion={() => ({
              ...HER,
              mood: isMad ? 'furious' : null,
              speed: 0,
              crouching: false,
              doing: doing.current,
            })}
            carrying={null}
          />
        )}
      </Suspense>
      {isOpen && isMad && (
        <group position={[HER.x, 0, HER.z]} rotation={[0, HER.turn, 0]}>
          <Steam y={faceHeight(look) + STEAM_OVER} />
        </group>
      )}
      {speech && (
        <group position={[HER.x + 1.7, 0, HER.z]}>
          <Bubble speech={speech} y={1.6} />
        </group>
      )}
      <Suspense>
        {isOpen && pet && (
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
