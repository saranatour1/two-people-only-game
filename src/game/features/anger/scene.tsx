import { Billboard } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import type { ReactNode } from 'react'
import { MathUtils, Vector3 } from 'three'
import type { Group } from 'three'
import type { GiftId, Scene } from '../../../../convex/lib/anger'
import { Cloth } from '../../world/cloth'
import type { Place } from '../../world/levels'
import { Ball } from '../../world/parts'
import { mover, strike, walker } from '../../world/walker'
import type { Partner } from '../feature'
import { gifts } from './gifts'
import { DoorLeaf, Pillow, Vase } from './props'
import { bang, swish, whump } from './sound'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What shows over someone's head. */
export type Temper = 'cloud' | 'silent' | null

export default function AngerScene({
  place,
  partner,
  mine,
  theirs,
  silent,
  scene,
  pillow,
  waiting,
  flowers,
  asleep,
}: {
  place: Place
  /** Where the partner is, if that is here. */
  partner: Partner['spot']
  mine: Temper
  theirs: Temper
  /** You turn your back on them. */
  silent: boolean
  /** Something that just happened, for as long as it takes. */
  scene: Scene | null
  pillow: { x: number; z: number } | null
  /** A gift that was put down. */
  waiting: GiftId | null
  flowers: boolean
  /** Somebody is on the sofa for the night. */
  asleep: boolean
}) {
  const flat = place === 'flat'
  const Gift = waiting && gifts[waiting]
  return (
    <>
      {mine && (
        <Over at={() => walker}>
          <Mark temper={mine} />
        </Over>
      )}
      {theirs && partner && (
        <Over at={() => partner}>
          <Mark temper={theirs} />
        </Over>
      )}
      {silent && partner && <ColdShoulder partner={partner} />}
      {scene?.kind === 'slam' && (flat || place === 'stairs') && (
        <Slam key={scene.id} seen={flat} />
      )}
      {flat && (
        <Suspense>
          {scene?.kind === 'pillow' ? (
            <Flight key={scene.id} {...scene} />
          ) : (
            pillow && (
              <group position={[pillow.x, 0, pillow.z]} rotation={[0, 0.7, 0]}>
                <Pillow />
              </group>
            )
          )}
          {flowers && (
            <group position={[2.68, 0.35, 2.56]}>
              <Vase />
            </group>
          )}
          {Gift && (
            <group position={[2.3, 0.35, 2.02]}>
              <Gift />
            </group>
          )}
          {asleep && (
            <Cloth
              at={[1.06, 0.64, 2.02]}
              size={[0.74, 0.42, 1.3]}
              color="#7f9399"
              seed={5}
              creases={0.03}
            />
          )}
        </Suspense>
      )}
    </>
  )
}

const HEAD = 1.78

/** Floats after someone, a little behind, like bad weather does. */
function Over({
  at,
  children,
}: {
  at: () => { x: number; z: number }
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const isNew = useRef(true)
  useFrame(({ clock }, delta) => {
    if (!group.current) return
    const { x, z } = at()
    const { position } = group.current
    const far = Math.hypot(position.x - x, position.z - z) > 5
    const share = isNew.current || far ? 1 : 1 - Math.exp(-6 * delta)
    isNew.current = false
    position.set(
      MathUtils.lerp(position.x, x, share),
      HEAD + (calm() ? 0 : Math.sin(clock.elapsedTime * 1.4) * 0.03),
      MathUtils.lerp(position.z, z, share),
    )
  })
  return <group ref={group}>{children}</group>
}

const Mark = ({ temper }: { temper: Temper }) =>
  temper === 'cloud' ? <Cloud /> : <Dots />

const PUFFS = [
  [0, 0.05, 0, 0.15],
  [0.16, 0.02, 0.03, 0.12],
  [-0.16, 0.02, -0.02, 0.125],
  [0.07, 0.11, -0.06, 0.12],
  [-0.08, 0.1, 0.05, 0.11],
  [0.27, -0.01, -0.01, 0.075],
  [-0.27, -0.01, 0.02, 0.08],
] as const
const DROPS = Array.from({ length: 16 }, (_, index) => ({
  x: Math.sin(index * 2.4) * 0.05 * (1 + (index % 5)),
  z: Math.cos(index * 2.4) * 0.03 * (1 + (index % 4)),
  starts: (index * 0.37) % 1,
}))

/** A small storm of their own. */
function Cloud() {
  const rain = useRef<Group>(null)
  useFrame(({ clock }) => {
    rain.current?.children.forEach((drop, index) => {
      const fallen = calm()
        ? DROPS[index].starts
        : (clock.elapsedTime * 1.5 + DROPS[index].starts) % 1
      drop.position.y = -0.05 - fallen * 0.34
    })
  })
  return (
    <group>
      {PUFFS.map(([x, y, z, size]) => (
        <Ball key={x} at={[x, y, z]} size={size} color="#6c747b" rough={1} />
      ))}
      <group ref={rain}>
        {DROPS.map(({ x, z, starts }) => (
          <mesh key={starts} position={[x, 0, z]}>
            <cylinderGeometry args={[0.003, 0.004, 0.06, 5]} />
            <meshBasicMaterial color="#7fb0c9" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Three dots that never turn into a message. */
const Dots = () => (
  <Billboard position={[0, 0.06, 0]}>
    <mesh scale={[1.55, 1, 1]}>
      <circleGeometry args={[0.13, 40]} />
      <meshBasicMaterial color="#f6f9f8" toneMapped={false} />
    </mesh>
    {[-0.08, 0, 0.08].map((x) => (
      <mesh key={x} position={[x, 0, 0.005]}>
        <circleGeometry args={[0.022, 20]} />
        <meshBasicMaterial color="#14292c" toneMapped={false} />
      </mesh>
    ))}
  </Billboard>
)

const TOO_CLOSE = 2.2

/** Whoever gives the silent treatment looks away when the other one comes near. */
function ColdShoulder({ partner }: { partner: NonNullable<Partner['spot']> }) {
  useFrame(() => {
    const x = walker.x - partner.x
    const z = walker.z - partner.z
    if (walker.walking || Math.hypot(x, z) > TOO_CLOSE) return
    if (mover.doing && mover.doing.id !== 'crossed') return
    walker.turn = Math.atan2(x, z)
    strike('crossed')
  })
  return null
}

/** Seconds until the door hits the frame. */
const DOOR_SHUTS_IN_S = 0.28
const HINGE = [-6.96, 0, 4.37] as const

/** The front door swings shut in front of the one that is always there. */
function Slam({ seen }: { seen: boolean }) {
  const time = useRef(0)
  const done = useRef(false)
  const group = useRef<Group>(null)
  const door = useRef<Group>(null)
  useFrame(({ camera }, delta) => {
    time.current += Math.min(delta, 0.1)
    const shut = Math.min(1, time.current / DOOR_SHUTS_IN_S)
    if (door.current) door.current.rotation.y = -1.35 * (1 - shut ** 2)
    if (shut < 1) return
    if (!done.current) {
      done.current = true
      bang()
    }
    const after = time.current - DOOR_SHUTS_IN_S
    if (group.current) group.current.visible = after < 0.5
    // The whole room feels it.
    if (after < 0.45 && !calm())
      camera.position.y += Math.sin(after * 70) * 0.05 * (1 - after / 0.45)
  })
  if (!seen) return null
  return (
    <group ref={group}>
      <mesh position={[-6.975, 1.03, 3.9]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.92, 2.04]} />
        <meshBasicMaterial color="#3a3f38" />
      </mesh>
      <group ref={door} position={HINGE}>
        <DoorLeaf />
      </group>
    </group>
  )
}

/** Seconds the arm takes to swing, and the pillow to land. */
const ARM_SWINGS_S = 0.35
const FLY = 0.65

/** The raised hand of whoever throws, seen from between their feet. */
const THROWING_HAND = { right: 0.36, up: 1.1, back: 0.1 }

function Flight({ from, to }: Extract<Scene, { kind: 'pillow' }>) {
  const far = Math.hypot(to.x - from.x, to.z - from.z) || 1
  const way = { x: (to.x - from.x) / far, z: (to.z - from.z) / far }
  const start = {
    x: from.x - way.z * THROWING_HAND.right - way.x * THROWING_HAND.back,
    z: from.z + way.x * THROWING_HAND.right - way.z * THROWING_HAND.back,
  }
  const time = useRef(0)
  const stage = useRef<'aim' | 'fly' | 'down'>('aim')
  const pillow = useRef<Group>(null)
  const at = useRef(new Vector3())
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.1)
    const share = MathUtils.clamp((time.current - ARM_SWINGS_S) / FLY, 0, 1)
    if (stage.current === 'aim' && share > 0) {
      stage.current = 'fly'
      swish()
    }
    if (stage.current === 'fly' && share === 1) {
      stage.current = 'down'
      whump()
    }
    if (!pillow.current) return
    at.current.set(
      MathUtils.lerp(start.x, to.x, share),
      MathUtils.lerp(THROWING_HAND.up, 0, share ** 2) +
        Math.sin(share * Math.PI) * 0.35,
      MathUtils.lerp(start.z, to.z, share),
    )
    pillow.current.position.copy(at.current)
    pillow.current.rotation.set((1 - share) * 7, 0.7, (1 - share) * 3)
  })
  return (
    <group ref={pillow}>
      <Pillow />
    </group>
  )
}
