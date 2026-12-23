import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, MeshBasicMaterial, PointLight } from 'three'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { Cone } from './cone'
import { OFFICERS, Officer } from './officer'
import { SPEAKER, coneAt } from './places'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What the police and your own bad ideas put in the flat. */
export default function HomeScene({
  visit,
  cones,
  playing,
}: {
  visit: { opened: boolean } | null
  cones: number
  playing: boolean
}) {
  return (
    <group>
      <Speaker playing={playing} />
      {Array.from({ length: cones }, (_, index) => (
        <group
          key={index}
          position={[coneAt(index).x, 0, coneAt(index).z]}
          rotation={[0, index * 0.7, 0]}
        >
          <Cone />
        </group>
      ))}
      {visit && <BlueLight />}
      {visit?.opened && (
        <>
          <OpenDoor />
          <Officer look={OFFICERS[0]} x={-6.3} z={3.86} turn={1.6} />
          <Officer look={OFFICERS[1]} x={-6.3} z={4.48} turn={1.75} />
        </>
      )}
    </group>
  )
}

function Speaker({ playing }: { playing: boolean }) {
  const cones = useRef<Group>(null)
  const { x, z } = SPEAKER
  useFrame(() => {
    const beat = playing && !calm() ? (serverNow() % 480) / 480 : 1
    cones.current?.scale.setScalar(1 + (1 - beat) * 0.12)
  })
  return (
    <group position={[x, 0, z]}>
      <Block
        at={[0, 0.5, 0]}
        size={[0.34, 1, 0.34]}
        color="#2a2623"
        scan="oak"
      />
      <group ref={cones} position={[0, 0.5, 0.172]}>
        <Baked>
          {[
            [0.13, -0.24],
            [0.13, 0.08],
            [0.05, 0.34],
          ].map(([radius, y]) => (
            <group key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <Rod
                at={[0, 0, 0]}
                radius={radius}
                height={0.014}
                color="#8f8a80"
                metal={0.6}
                rough={0.4}
              />
              <Rod
                at={[0, 0.004, 0]}
                radius={radius * 0.88}
                height={0.014}
                color="#151515"
              />
              <Rod
                at={[0, 0.008, 0]}
                radius={radius * 0.32}
                height={0.02}
                color="#3a3a3a"
                rough={0.3}
              />
            </group>
          ))}
        </Baked>
      </group>
      <Rod
        at={[0.13, 0.95, 0.175]}
        radius={0.008}
        height={0.006}
        rotation={[Math.PI / 2, 0, 0]}
        color={playing ? '#58e07a' : '#7a2b22'}
        glow={playing ? 1.5 : 0.2}
      />
    </group>
  )
}

/** The car is down in the street, its light comes in at the window and the door. */
function BlueLight() {
  const window = useRef<PointLight>(null)
  const door = useRef<PointLight>(null)
  const gap = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    // Once a second, and soft at the edges. Steady for whoever asked for calm.
    const turn = (serverNow() % 1_000) / 1_000
    const bright = calm() ? 0.5 : Math.max(0, Math.sin(turn * Math.PI * 2))
    if (window.current) window.current.intensity = 26 * bright
    if (door.current) door.current.intensity = 9 * bright
    if (gap.current) gap.current.opacity = 0.25 + 0.6 * bright
  })
  return (
    <>
      <pointLight
        ref={window}
        position={[-6.3, 1.9, 1.2]}
        color="#2f6bff"
        distance={9}
      />
      <pointLight
        ref={door}
        position={[-6.5, 0.7, 3.9]}
        color="#2f6bff"
        distance={5}
      />
      <mesh position={[-6.78, 0.03, 3.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 0.86]} />
        <meshBasicMaterial
          ref={gap}
          color="#6d9bff"
          transparent
          toneMapped={false}
        />
      </mesh>
    </>
  )
}

/** Laid over the closed one, which is part of the walls. */
function OpenDoor() {
  return (
    <group>
      <mesh position={[-6.915, 1.03, 3.9]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.9, 2.05]} />
        <meshStandardMaterial
          color="#6f7763"
          emissive="#5b5237"
          emissiveIntensity={0.5}
          roughness={0.9}
        />
      </mesh>
      <group position={[-6.93, 0, 3.44]} rotation={[0, 0.1, 0]}>
        <Block
          at={[0.45, 1.03, 0]}
          size={[0.9, 2.03, 0.05]}
          color="#efede6"
          rough={0.45}
          round={0.008}
        />
        <Rod
          at={[0.8, 1.05, 0.06]}
          radius={0.012}
          height={0.13}
          rotation={[0, 0, Math.PI / 2]}
          color="#b9bdbd"
          metal={0.8}
          rough={0.3}
        />
      </group>
    </group>
  )
}
