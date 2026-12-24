import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { MeshStandardMaterial, Object3D } from 'three'
import type { Group, InstancedMesh } from 'three'
import { BOTTLES, BOTTLE_MACHINE } from '../../../../convex/lib/sleep'
import type { BottleId, Find } from '../../../../convex/lib/sleep'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { Found, LOOKS, bottleShape } from './things'

type Cluster = { index: number; x: number; z: number; bottles: Array<BottleId> }
const IDS = Object.keys(BOTTLES) as Array<BottleId>
const MOST = 80
/** A bit larger than life, or nobody would see them from the street. */
const FIND_SCALE = 1.35
const FIND_BIGGER = 1.8

/** Bottles, things for a sleeping partner, and the machine. */
export default function Town({
  clusters,
  finds,
}: {
  clusters: ReadonlyArray<Cluster>
  finds: ReadonlyArray<Find>
}) {
  return (
    <>
      {IDS.map((id) => (
        <Bottles key={id} id={id} clusters={clusters} />
      ))}
      {clusters.map(({ index, x, z }) => (
        <Coin key={index} x={x} z={z} />
      ))}
      {finds.map(({ number, kind, x, z }) => (
        <group key={number} position={[x, 0, z]} rotation={[0, number, 0]}>
          <group scale={FIND_BIGGER}>
            <Found kind={kind} />
          </group>
          <Floating>
            <mesh rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.15, 0.28, 20]} />
              <meshBasicMaterial color="#f2b33d" toneMapped={false} />
            </mesh>
          </Floating>
        </group>
      ))}
      <Baked>
        <Machine />
      </Baked>
    </>
  )
}

/** All bottles of one sort in one go. */
function Bottles({
  id,
  clusters,
}: {
  id: BottleId
  clusters: ReadonlyArray<Cluster>
}) {
  const mesh = useRef<InstancedMesh>(null)
  const shape = useMemo(() => bottleShape(id), [id])
  const material = useMemo(() => new MeshStandardMaterial(LOOKS[id]), [id])
  // The clock ticks every second, but bottles do not move.
  const key = clusters.map((one) => `${one.index}${one.bottles}`).join()
  useLayoutEffect(() => {
    if (!mesh.current) return
    const put = new Object3D()
    let many = 0
    for (const { x, z, bottles, index } of clusters)
      bottles.forEach((bottle, place) => {
        if (bottle !== id || many >= MOST) return
        const angle = place * 1.26 + index
        // One has always fallen over.
        const fallen = place === 2
        put.position.set(
          x + Math.cos(angle) * 0.17,
          fallen ? 0.05 : 0,
          z + Math.sin(angle) * 0.17,
        )
        put.rotation.set(fallen ? Math.PI / 2 : 0, angle, 0)
        put.scale.setScalar(FIND_SCALE)
        put.updateMatrix()
        mesh.current!.setMatrixAt(many++, put.matrix)
      })
    mesh.current.count = many
    mesh.current.instanceMatrix.needsUpdate = true
  }, [id, key])
  return (
    <instancedMesh
      ref={mesh}
      args={[shape, material, MOST]}
      // They are all over town.
      frustumCulled={false}
      castShadow
    />
  )
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Floating({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!group.current || calm()) return
    group.current.position.y = 1.3 + Math.sin(clock.elapsedTime * 3) * 0.08
    group.current.rotation.y = clock.elapsedTime * 1.5
  })
  return (
    <group ref={group} position={[0, 1.3, 0]}>
      {children}
    </group>
  )
}

/** Shows from across the square that there is money on the ground, or higher up. */
export const Coin = ({ x, y = 0, z }: { x: number; y?: number; z: number }) => (
  <group position={[x, y, z]}>
    <Floating>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.03, 28]} />
        <meshBasicMaterial color="#f2b33d" toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.034, 28]} />
        <meshBasicMaterial color="#d89420" toneMapped={false} />
      </mesh>
    </Floating>
  </group>
)

/** Takes bottles, gives money. It faces the car park. */
function Machine() {
  return (
    <group
      position={[BOTTLE_MACHINE.x, 0, BOTTLE_MACHINE.z]}
      rotation={[0, Math.PI - 0.117, 0]}
    >
      <Block
        at={[0, 1, 0]}
        size={[1.1, 2, 0.6]}
        color="#e8e6df"
        rough={0.45}
        metal={0.2}
        round={0.03}
      />
      <Block
        at={[0, 1.86, 0.02]}
        size={[1.12, 0.34, 0.62]}
        color="#2f7d4f"
        rough={0.5}
        round={0.03}
      />
      <mesh position={[0, 1.86, 0.332]}>
        <planeGeometry args={[1, 0.25]} />
        <meshStandardMaterial
          map={sign('PFAND', '#ffffff', '#2f7d4f')}
          roughness={0.5}
        />
      </mesh>
      <Rod
        at={[-0.2, 1.25, 0.28]}
        radius={0.19}
        height={0.08}
        rotation={[Math.PI / 2, 0, 0]}
        color="#aeb4b6"
        metal={0.9}
        rough={0.3}
      />
      <Rod
        at={[-0.2, 1.25, 0.285]}
        radius={0.145}
        height={0.08}
        rotation={[Math.PI / 2, 0, 0]}
        color="#121415"
        rough={0.9}
      />
      <Block
        at={[0.3, 1.34, 0.3]}
        size={[0.3, 0.22, 0.02]}
        color="#9fd8b4"
        glow={0.6}
        round={0.008}
      />
      <Block
        at={[0.3, 1.08, 0.3]}
        size={[0.2, 0.035, 0.03]}
        color="#1b1d1e"
        round={0.008}
      />
      <Block
        at={[0, 0.05, 0.02]}
        size={[1.06, 0.1, 0.6]}
        color="#3b3f41"
        round={0.01}
      />
    </group>
  )
}
