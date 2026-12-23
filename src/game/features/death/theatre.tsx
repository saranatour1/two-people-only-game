import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AgXToneMapping, MathUtils } from 'three'
import type { Group } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { PetBody } from '../../world/pet-body'
import type { PetMotion } from '../../world/pet-body'
import { Model, PlaceLight } from '../../world/real'
import { Tub } from '../bath/tub'
import { bodyAt, lineAt } from '../anger/play'
import { WATER } from '../bath/places'
import { Ghost } from './ghost'
import { Salad } from './salad'
import type { Reenactment } from './scenes'
import { horn, thud } from './sound'
import { TRAIN_LENGTH } from './railway'
import { Trackside } from './trackside'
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
      <color attach="background" args={['#2a2c2b']} />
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
        intensity={scene.place === 'railway' ? 0.65 : 0.55}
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
      {scene.leaps !== undefined ? (
        <PetBody look={pet} motion={() => petLeaps(scene, time.current)} />
      ) : (
        scene.place !== 'railway' && (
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
        )
      )}
    </>
  )
}

/** Where the bathtub is, and where the pet goes from there. */
const BATH = { x: 0.35, z: -0.6 }
const CORNER = { x: 2.5, z: 1.25 }

/** Out of the bath at one of them, into its corner, and then at the other. */
function petLeaps(
  { leaps = 0, falls, ...scene }: Reenactment,
  now: number,
): PetMotion {
  const you = bodyAt(scene, 'you', falls.you)
  const them = bodyAt(scene, 'them', falls.them)!
  const beside = (at: { x: number; z: number }, side: number) => ({
    x: at.x + side * 0.42,
    z: at.z + 0.12,
  })
  // Where it is by when, and how high it jumps on the way there.
  const stops = [
    { at: leaps, ...BATH, y: 0.24, over: 0 },
    { at: leaps + 0.45, ...beside(them, 1), y: 0, over: 0.75 },
    { at: leaps + 0.9, ...beside(them, 1), y: 0, over: 0.3 },
    { at: leaps + 1.8, ...CORNER, y: 0, over: 0 },
    ...(you
      ? [
          { at: falls.you - 0.7, ...CORNER, y: 0, over: 0 },
          { at: falls.you - 0.25, ...beside(you, 1), y: 0, over: 0.6 },
          { at: falls.you + 0.3, ...beside(you, 1), y: 0, over: 0.3 },
          { at: falls.you + 1, ...CORNER, y: 0, over: 0 },
        ]
      : []),
  ]
  const next = stops.findIndex(({ at }) => at > now)
  const to = stops.at(next)!
  const from = next > 0 ? stops[next - 1] : to
  const share = to.at > from.at ? (now - from.at) / (to.at - from.at) : 1
  const goes = Math.hypot(to.x - from.x, to.z - from.z) > 0.1
  const inBath = next === 0
  return {
    x: MathUtils.lerp(from.x, to.x, share),
    z: MathUtils.lerp(from.z, to.z, share),
    y:
      MathUtils.lerp(from.y, to.y, share) + Math.sin(share * Math.PI) * to.over,
    turn: goes ? Math.atan2(to.x - from.x, to.z - from.z) : inBath ? 1.2 : -0.9,
    speed: goes ? 1.2 : 0,
    does: inBath ? ['Idle'] : ['Sit'],
    feels: 'cross',
    hand: goes ? undefined : 'wary',
    wet: 1,
    races: goes,
    cries: !inBath && from.over + to.over > 0 ? 1 : 0,
    trembles: inBath ? Math.max(0, now / leaps) : 0,
  }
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
        <Trackside z={RAILS_Z} />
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
      ) : scene.place === 'bath' ? (
        <>
          <group position={[BATH.x, 0, BATH.z]}>
            <Tub />
            <mesh
              rotation-x={-Math.PI / 2}
              position-y={WATER}
              scale={[0.63, 0.335, 1]}
            >
              <circleGeometry args={[1, 48]} />
              <meshStandardMaterial
                color="#a9cfd2"
                transparent
                opacity={0.7}
                roughness={0.08}
              />
            </mesh>
          </group>
          <Model name="plant-tall" at={[-3, 0, -1.1]} />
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
