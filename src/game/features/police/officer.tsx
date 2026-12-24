import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Vector3 } from 'three'
import type { Group, Object3D } from 'three'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { sign } from '../../world/textures'

const NAVY = '#1c2740'
const UNIFORM = { top: 'navy', bottom: 'navy', shoes: 'black' } as const

export const OFFICERS: ReadonlyArray<Look> = [
  { ...inOriginalColors('honey', 'shirt'), ...UNIFORM, height: 1, width: 1 },
  { ...inOriginalColors('sprout', 'shirt'), ...UNIFORM, height: 1 },
]

/** Someone in uniform who stands there and waits. */
export function Officer({
  look,
  x,
  z,
  turn,
}: {
  look: Look
  x: number
  z: number
  turn: number
}) {
  const body = useRef<Group>(null)
  const cap = useRef<Group>(null)
  const head = useRef<Object3D>(null)
  const at = useRef(new Vector3())
  // The cap goes where the head goes, on top of whatever it does.
  useFrame(() => {
    head.current ??= body.current?.getObjectByName('Bip01_Head') ?? null
    if (!head.current || !cap.current) return
    head.current.getWorldPosition(at.current)
    cap.current.position.copy(at.current)
    cap.current.rotation.y = turn
    cap.current.visible = true
  })
  return (
    <>
      <group ref={body}>
        <Person
          look={look}
          carrying={null}
          motion={() => ({
            x,
            z,
            turn,
            speed: 0,
            crouching: false,
            doing: null,
          })}
        />
      </group>
      <group ref={cap} visible={false}>
        <Cap />
      </group>
    </>
  )
}

/** Measured from the joint where the head sits on the neck. */
function Cap() {
  return (
    <group position={[0, 0.25, 0]} rotation={[-0.08, 0, 0]} scale={1.75}>
      <Rod
        at={[0, 0, 0]}
        radius={0.104}
        top={0.108}
        height={0.05}
        color="#11182a"
      />
      <Rod
        at={[0, 0.05, 0.004]}
        radius={0.108}
        top={0.142}
        height={0.055}
        color={NAVY}
      />
      <Rod
        at={[0, 0.083, 0.004]}
        radius={0.142}
        top={0.125}
        height={0.014}
        color={NAVY}
      />
      <Block
        at={[0, -0.022, 0.115]}
        size={[0.17, 0.008, 0.09]}
        tilt={0.32}
        color="#0b0d12"
        rough={0.2}
        round={0.003}
      />
      <Rod
        at={[0, 0.04, 0.123]}
        radius={0.02}
        height={0.012}
        rotation={[1.2, 0, 0]}
        color="#d8dcdf"
        metal={0.8}
        rough={0.3}
      />
    </group>
  )
}

/** The word on a wall, a car or a door, white on blue. */
export function PoliceSign({
  at,
  size,
}: {
  at: [number, number, number]
  size: [number, number]
}) {
  return (
    <mesh position={at}>
      <planeGeometry args={size} />
      <meshStandardMaterial
        map={sign('POLIZEI', '#ffffff', '#14438f')}
        emissive="#14438f"
        emissiveIntensity={0.35}
        roughness={0.5}
      />
    </mesh>
  )
}
