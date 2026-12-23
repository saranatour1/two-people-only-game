import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AgXToneMapping, MathUtils } from 'three'
import type { Group } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { PetBody } from '../../world/pet-body'
import { Model, PlaceLight } from '../../world/real'
import { bodyAt, lineAt } from '../anger/play'
import { Ghost } from './ghost'
import { Salad } from './salad'
import type { Reenactment } from './scenes'
import { horn, thud } from './sound'
import { TRAIN_LENGTH } from './railway'
import { Car } from './train'

type Role = 'them' | 'you'
/** After the fall, before the sheet comes up. A train has to pass first. */
const RISES_AFTER = 1.3
const RISES_AFTER_TRAIN = 2.3
const TRAIN_SPEED = 27
const RAILS_Z = -0.4

/** How it happened, played by the people it happened to. */
export default function Theatre({
  scene,
  looks,
  pet,
  onLine,
  onOver,
}: {
  scene: Reenactment
  looks: Record<Role, Look>
  pet: string
  onLine: (line: string | null) => void
  onOver: () => void
}) {
  return (
    <Canvas
      shadows
      role="img"
      aria-label="How it happened"
      dpr={[1, 1.5]}
      gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.15 }}
      camera={{ position: [0, 1.95, 9.3], fov: 24, near: 0.5, far: 60 }}
      onCreated={({ camera }) => camera.lookAt(0, 1, 0)}
    >
      <color
        attach="background"
        args={[scene.place === 'railway' ? '#a9b4c4' : '#2a2c2b']}
      />
      <Suspense>
        <Stage
          scene={scene}
          looks={looks}
          pet={pet}
          onLine={onLine}
          onOver={onOver}
        />
      </Suspense>
    </Canvas>
  )
}

/** Its clock starts once everybody has been loaded. */
function Stage({
  scene,
  looks,
  pet,
  onLine,
  onOver,
}: Parameters<typeof Theatre>[0]) {
  const time = useRef(0)
  const line = useRef<string | null>(null)
  const over = useRef(false)
  /** Whoever the train took is not there any more. */
  const [taken, setTaken] = useState(false)
  useFrame((_, delta) => {
    const before = time.current
    time.current += Math.min(delta, 0.1)
    const now = time.current
    const passes = (moment: number) => before < moment && now >= moment
    const next = lineAt(scene, now)
    if (next !== line.current) {
      line.current = next
      onLine(next)
    }
    for (const role of ['them', 'you'] as const)
      if (scene.starts[role] && passes(scene.falls[role] + 0.3)) thud()
    if (scene.train !== undefined) {
      if (passes(scene.train - 1.2)) horn(1)
      if (passes(scene.train)) setTaken(true)
    }
    if (!over.current && now > scene.seconds) {
      over.current = true
      onOver()
    }
  })
  const motion = (role: Role) => () => {
    const down = time.current >= scene.falls[role]
    const body = bodyAt(scene, role, Math.min(time.current, scene.falls[role]))!
    if (!down) return { ...body, crouching: false, seat: null }
    return {
      ...body,
      speed: 0,
      // On their backs, head to head.
      turn: ((role === 'them' ? -1 : 1) * Math.PI) / 2,
      doing: { id: 'lie' as const, count: 99 },
      crouching: false,
      seat: { y: 0, pose: 'lie' as const },
    }
  }
  const roles = (['them', 'you'] as const).filter((role) => scene.starts[role])
  return (
    <>
      <PlaceLight
        name={scene.place === 'railway' ? 'sky' : 'room'}
        intensity={0.55}
      />
      <directionalLight
        position={[-3, 6, 6]}
        intensity={2.4}
        color="#fff0dc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-normalBias={0.03}
      />
      <Set scene={scene} time={() => time.current} />
      {roles
        .filter((role) => !(taken && role === 'them'))
        .map((role) => (
          <Person
            key={role}
            look={looks[role]}
            motion={motion(role)}
            carrying={null}
          />
        ))}
      {roles.map((role) => {
        const { x, z } = bodyAt(scene, role, scene.falls[role])!
        return (
          <Rising
            key={role}
            from={{ x, z }}
            side={roles.length === 1 ? 0 : role === 'them' ? -1 : 1}
            since={() =>
              time.current -
              scene.falls[role] -
              (scene.train !== undefined && role === 'them'
                ? RISES_AFTER_TRAIN
                : RISES_AFTER)
            }
          />
        )
      })}
      {scene.place !== 'railway' && (
        <PetBody
          look={pet}
          motion={() => ({
            x: 2.35,
            z: 1.35,
            turn: -0.9,
            speed: 0,
            does: ['Sit'],
            feels: 'cross',
            refuses:
              time.current > scene.falls.them + 1 &&
              time.current < scene.falls.them + 3,
          })}
        />
      )}
    </>
  )
}

/** Up out of the body, and then to each other. */
function Rising({
  from,
  side,
  since,
}: {
  from: { x: number; z: number }
  side: -1 | 0 | 1
  since: () => number
}) {
  const ghost = useRef<Group>(null)
  useFrame(() => {
    if (!ghost.current) return
    const now = since()
    ghost.current.visible = now > 0
    const up = MathUtils.smoothstep(now, 0, 1.8)
    const together = MathUtils.smoothstep(now, 1.4, 3.2)
    ghost.current.scale.setScalar(MathUtils.lerp(0.3, 0.9, up))
    ghost.current.position.set(
      MathUtils.lerp(from.x, side * 0.5, together),
      MathUtils.lerp(0, 0.62, up) + Math.sin(now * 1.8 + side) * 0.06 * up,
      // Close to the audience, wherever they fell.
      MathUtils.lerp(from.z - 0.15, 0.4, together),
    )
    ghost.current.rotation.set(
      0,
      side * -0.45 * together,
      Math.sin(now * 1.3 + side) * 0.06,
    )
  })
  return (
    <group ref={ghost} visible={false}>
      <Ghost />
    </group>
  )
}

/** Not there any more, or not yet. */
function When({ is, children }: { is: () => boolean; children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame(() => {
    if (group.current) group.current.visible = is()
  })
  return <group ref={group}>{children}</group>
}

function Set({ scene, time }: { scene: Reenactment; time: () => number }) {
  const train = useRef<Group>(null)
  useFrame(() => {
    if (train.current && scene.train !== undefined)
      train.current.position.x = (time() - scene.train) * TRAIN_SPEED
  })
  if (scene.place === 'railway')
    return (
      <>
        <Floor at={[0, 0, 0]} size={[30, 14]} scan="stone" color="#9a968c" />
        <Block at={[0, 0.9, -7]} size={[40, 1.8, 0.4]} color="#5d7350" />
        {Array.from({ length: 27 }, (_, index) => (
          <Block
            key={index}
            at={[(index - 13) * 0.65, 0.03, RAILS_Z]}
            size={[0.24, 0.1, 2.5]}
            color="#6a5a4c"
            scan="oak"
          />
        ))}
        {[-0.75, 0.75].map((side) => (
          <Block
            key={side}
            at={[0, 0.13, RAILS_Z + side]}
            size={[30, 0.12, 0.08]}
            color="#a39a92"
            metal={0.8}
            rough={0.35}
          />
        ))}
        <group position={[2.55, 0, 1.3]}>
          <Rod at={[0, 1.1, 0]} radius={0.05} height={2.2} color="#aeb4b5" />
          <Block at={[0, 2.1, 0]} size={[0.36, 0.7, 0.18]} color="#17191b" />
          <Rod
            at={[0, 2.26, 0.09]}
            radius={0.11}
            height={0.04}
            rotation={[Math.PI / 2, 0, 0]}
            color="#ff2a1c"
            glow={0.9}
          />
          <Rod
            at={[0, 1.94, 0.09]}
            radius={0.11}
            height={0.04}
            rotation={[Math.PI / 2, 0, 0]}
            color="#173d24"
          />
        </group>
        <When is={() => time() < 5.2}>
          <Rod
            at={[-0.35, 0.16, 0]}
            radius={0.09}
            height={0.03}
            rotation={[0.5, 0, 0.3]}
            color="#e2b04a"
            metal={0.9}
            rough={0.3}
            glow={0.3}
          />
        </When>
        <group ref={train} position={[-200, 0.1, RAILS_Z]}>
          <Car />
          <group position={[-TRAIN_LENGTH / 2, 0, 0]}>
            <Car last />
          </group>
        </group>
      </>
    )
  return (
    <>
      <Floor at={[0, 0, 0]} size={[12, 6]} scan="parquet" color="#d9b48c" />
      <Block
        at={[0, 2, -1.7]}
        size={[12, 4, 0.1]}
        color="#e6dfd0"
        scan="plaster"
        round={0.004}
      />
      {scene.place === 'kitchen' ? (
        <>
          <Block
            at={[0.2, 0.45, -1.25]}
            size={[4.6, 0.9, 0.62]}
            color="#9aa69c"
            rough={0.5}
          />
          <Block
            at={[0.2, 0.92, -1.23]}
            size={[4.7, 0.05, 0.68]}
            color="#c99f6c"
            scan="oak"
          />
          <Model name="kettle" at={[1.6, 0.94, -1.25]} turn={-0.6} />
          <Block
            at={[-2.6, 0.95, -1.25]}
            size={[0.75, 1.9, 0.68]}
            color="#e9e9e4"
            rough={0.35}
            round={0.05}
          />
          <group position={[0.35, 0.94, -1.05]} scale={1.8}>
            <Salad stage="alive" />
          </group>
        </>
      ) : (
        <>
          <Model name="side-table" at={[-2.3, 0, -0.6]} />
          <Model name="desk-lamp" at={[-2.3, 0.55, -0.6]} turn={0.6} />
          <Model name="plant-tall" at={[2.9, 0, -1.1]} />
        </>
      )}
    </>
  )
}
