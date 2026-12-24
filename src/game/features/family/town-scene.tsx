import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { REGISTRY } from '../../../../convex/lib/family'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { FLOWERS, REGISTRY_FRONT } from './places'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The registry office. The flowers are on the budget of last year. */
export default function TownScene({ wedding }: { wedding: boolean }) {
  return (
    <>
      <group
        position={[REGISTRY_FRONT.x, 0, REGISTRY_FRONT.z]}
        rotation={[0, REGISTRY_FRONT.turn, 0]}
      >
        <Baked>
          <Block
            at={[0, 2.95, 0.12]}
            size={[2.7, 0.7, 0.12]}
            color="#7c2d3a"
            rough={0.5}
          />
          <mesh position={[0, 2.95, 0.185]}>
            <planeGeometry args={[2.4, 0.6]} />
            <meshStandardMaterial
              map={sign('Standesamt', '#fbf7ec', '#7c2d3a')}
            />
          </mesh>
          {/* A door for two, with an arch of roses over it. */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <Block
                at={[side * 0.46, 1.17, 0.12]}
                size={[0.9, 2.34, 0.3]}
                color="#8a5a34"
                scan="oak"
              />
              <Rod
                at={[side * 0.1, 1.05, 0.3]}
                radius={0.028}
                height={0.2}
                color="#c9a24a"
                metal={0.8}
                rough={0.3}
              />
            </group>
          ))}
          {FLOWERS.map(({ x, z }) => (
            <Tub key={x} at={[x, 0, z]} />
          ))}
          {Array.from({ length: 23 }, (_, index) => {
            const share = index / 22
            const turn = Math.PI * share
            return (
              <Ball
                key={index}
                at={[
                  Math.cos(turn) * 1.12,
                  1.55 + Math.sin(turn) * 0.92,
                  0.3 + (index % 3) * 0.04,
                ]}
                size={index % 2 ? 0.11 : 0.085}
                color={['#d9667b', '#f3e9e2', '#4f7a4a'][index % 3]}
                rough={0.9}
              />
            )
          })}
          <Block
            at={[0, 0.015, 1.7]}
            size={[1.5, 0.03, 3]}
            color="#a02c3a"
            rough={1}
            round={0.01}
          />
        </Baked>
      </group>
      {wedding && !calm() && <Confetti />}
    </>
  )
}

const Tub = ({ at }: { at: [number, number, number] }) => (
  <group position={at}>
    <Rod
      at={[0, 0.22, 0]}
      radius={0.2}
      top={0.27}
      height={0.44}
      color="#b9b2a4"
      rough={0.9}
    />
    {Array.from({ length: 9 }, (_, index) => (
      <Ball
        key={index}
        at={[
          Math.sin(index * 2.4) * 0.17,
          0.5 + (index % 3) * 0.09,
          Math.cos(index * 2.4) * 0.17,
        ]}
        size={index % 3 ? 0.1 : 0.085}
        color={index % 3 ? '#4f7a4a' : '#f3e9e2'}
        rough={0.9}
      />
    ))}
  </group>
)

const PIECES = 280
const COLORS = ['#d9667b', '#ecca52', '#7fb2e0', '#7cc7a2', '#ffffff']

/** The caretaker will ask who is going to sweep that up. */
function Confetti() {
  const mesh = useRef<InstancedMesh>(null)
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, () => ({
        x: REGISTRY.x + (Math.random() - 0.5) * 6,
        z: REGISTRY.z + (Math.random() - 0.5) * 6,
        y: 3.5 + Math.random() * 6,
        falls: 0.9 + Math.random() * 0.8,
        phase: Math.random() * 6,
      })),
    [],
  )
  const began = useRef<number>(undefined)
  const one = useMemo(() => new Object3D(), [])
  const place = (time: number) => {
    const all = mesh.current
    if (!all) return
    pieces.forEach(({ x, y, z, falls, phase }, index) => {
      const height = Math.max(0.03, y - time * falls)
      const flies = height > 0.03
      const swing = Math.min(time, (y - 0.03) / falls)
      one.position.set(
        x + Math.sin(swing * 2 + phase) * 0.25,
        height,
        z + Math.cos(swing * 1.7 + phase) * 0.25,
      )
      one.rotation.set(
        flies ? time * 5 + phase : Math.PI / 2,
        flies ? time * 3 : 0,
        phase,
      )
      one.updateMatrix()
      all.setMatrixAt(index, one.matrix)
    })
    all.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    const paint = new Color()
    pieces.forEach((_, index) =>
      mesh.current?.setColorAt(index, paint.set(COLORS[index % COLORS.length])),
    )
    place(0)
  }, [])
  useFrame(({ clock }) => {
    began.current ??= clock.elapsedTime
    place(clock.elapsedTime - began.current)
  })
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, PIECES]}
      frustumCulled={false}
    >
      <planeGeometry args={[0.09, 0.055]} />
      <meshStandardMaterial side={DoubleSide} />
    </instancedMesh>
  )
}
