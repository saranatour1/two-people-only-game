import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  MathUtils,
  Matrix4,
  Quaternion,
  RingGeometry,
  Vector3,
} from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import type { Tool } from '../../../../convex/lib/bath'
import { Baked } from '../../world/baked'
import { TUB } from '../../world/levels'
import { makeLather } from '../../world/suds'
import { touches } from '../../world/touch'
import type { Touch, Whose } from '../../world/touch'
import { catSpot } from '../../world/walker'
import { PALM_THICKNESS_M, hand } from '../care/hand'
import { leavesNow, racingFor, shakeNow, washNow, wetNow } from './pet'
import { SHOWER_ABOVE_FUR_M, WATER_HEIGHT_M } from './places'
import { Towel } from './towel'
import { Tub } from './tub'
import { WATER_HALF_SIZE, Water, isOverWater, ripple } from './water'

const matrix = new Matrix4()
const spot = new Vector3()
const size = new Vector3()
const still = new Quaternion()
const lies = new Quaternion().setFromAxisAngle(
  new Vector3(1, 0, 0),
  -Math.PI / 2,
)
const UP = new Vector3(0, 1, 0)
const DOWN = new Vector3(0, -1, 0)
const NOWHERE = new Matrix4().makeScale(0, 0, 0)

/** The tub, and everything that is wet around it. */
export default function BathScene({
  tools,
}: {
  /** What each of you has in your hand, while you wash it. */
  tools: Record<Whose, Tool | null>
}) {
  return (
    <>
      <group position={[TUB.x, 0, TUB.z]}>
        <Baked>
          <Tub />
        </Baked>
        <Water />
        <Foam />
      </group>
      <Drops tools={tools} />
      <Puddles />
      <InHand whose="own" tool={tools.own} />
      <InHand whose="partner" tool={tools.partner} />
    </>
  )
}

/** Different in size and place, and the same in every browser. */
const scatter = (index: number, of: number) => {
  const value = Math.sin(index * 127.1 + of * 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** Bubbles that rise from it, how fast, and how far. */
const BUBBLE_COUNT = 14
const RISES = { every: 4.5, high: 0.75 }

/** Lather on the water, and a few bubbles over it. What is on the coat is part of the pet. */
function Foam() {
  const lather = useRef<Mesh>(null)
  const bubbles = useRef<InstancedMesh>(null)
  const { geometry, material, soap } = useMemo(() => {
    const soap = { value: 0 }
    const geometry = new RingGeometry(0.001, 1, 96, 40).rotateX(-Math.PI / 2)
    geometry.scale(WATER_HALF_SIZE.x, 1, WATER_HALF_SIZE.z)
    const { position } = geometry.attributes
    const holds = new Float32Array(position.count)
    for (let index = 0; index < position.count; index++) {
      const out = Math.hypot(
        position.getX(index) / WATER_HALF_SIZE.x,
        position.getZ(index) / WATER_HALF_SIZE.z,
      )
      holds[index] = 1 - MathUtils.smoothstep(out, 0.9, 1)
    }
    geometry.setAttribute('holds', new BufferAttribute(holds, 1))
    geometry.setAttribute('rest', position.clone())
    const material = makeLather(soap, { least: 0.003, most: 0.022 })
    return { geometry, material, soap }
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  useFrame(({ clock }, delta) => {
    if (!lather.current || !bubbles.current) return
    const wash = washNow()
    soap.value = MathUtils.damp(
      soap.value,
      ((wash?.foam ?? 0) / 100) * (wash?.out ? 0.7 : 1),
      3,
      Math.min(delta, 0.1),
    )
    const shows = soap.value > 0.02
    lather.current.visible = shows
    lather.current.position.y =
      WATER_HEIGHT_M + Math.sin(clock.elapsedTime * 1.7) * 0.002
    bubbles.current.visible = shows
    if (!shows) return
    for (let index = 0; index < BUBBLE_COUNT; index++) {
      const time = clock.elapsedTime / RISES.every + scatter(index, 1)
      const share = time % 1
      const turn = Math.floor(time) * BUBBLE_COUNT + index
      const way = scatter(turn, 2) * Math.PI * 2
      const out = 0.35 + 0.55 * scatter(turn, 3)
      const sways = Math.sin(time * 9 + index) * 0.03
      // It grows out of the lather, and is gone before it gets far.
      const wide =
        soap.value *
        (0.01 + 0.016 * scatter(turn, 4)) *
        MathUtils.smoothstep(share, 0, 0.12) *
        (share < 0.96 ? 1 : 0)
      spot.set(
        Math.cos(way) * out * WATER_HALF_SIZE.x + sways,
        WATER_HEIGHT_M +
          0.02 +
          share * RISES.high * (0.6 + 0.4 * scatter(turn, 5)),
        Math.sin(way) * out * WATER_HALF_SIZE.z,
      )
      bubbles.current.setMatrixAt(
        index,
        matrix.compose(spot, still, size.setScalar(wide)),
      )
    }
    bubbles.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh
        ref={lather}
        geometry={geometry}
        material={material}
        visible={false}
        receiveShadow
      />
      <instancedMesh
        ref={bubbles}
        args={[undefined, undefined, BUBBLE_COUNT]}
        frustumCulled={false}
        visible={false}
      >
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial
          color="#eaf7fb"
          roughness={0.02}
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  )
}

const DROPS = 520
/** Drops a second out of the shower, off a pet that shakes and off one that runs. */
const DROPS_PER_SECOND = { shower: 1100, shakes: 260, runs: 45, drips: 16 }
const GRAVITY = 6
/** How fast water comes out of the shower, in metres a second. */
const SHOWER_SPEED = 2.3
/** From the middle of the hand to the holes of the shower head, in metres. */
const HAND_TO_NOZZLE_M = 0.1

type Drop = {
  at: Vector3
  speed: Vector3
  /** Seconds. */
  left: number
  big: number
  /** It ends on the coat, where it bursts, and not in the air. */
  lands: boolean
}

/** Which way a shower head points: at the fur under the hand. */
const aimOf = ({ out }: Touch, into: Vector3) =>
  into
    .copy(out)
    .multiplyScalar(-(PALM_THICKNESS_M + SHOWER_ABOVE_FUR_M * 0.4))
    .addScaledVector(UP, -SHOWER_ABOVE_FUR_M)

function Drops({ tools }: { tools: Record<Whose, Tool | null> }) {
  const drops = useRef<InstancedMesh>(null)
  const all = useMemo<Array<Drop>>(
    () =>
      Array.from({ length: DROPS }, () => ({
        at: new Vector3(),
        speed: new Vector3(),
        left: 0,
        big: 1,
        lands: false,
      })),
    [],
  )
  const next = useRef(0)
  const owed = useRef(0)
  const isIn = useRef(true)
  const turned = useMemo(() => new Quaternion(), [])
  const aim = useMemo(() => new Vector3(), [])
  useFrame((_, delta) => {
    if (!drops.current) return
    const seconds = Math.min(delta, 0.1)
    const throwOne = (place: (drop: Drop) => void) => {
      const drop = all[next.current++ % DROPS]
      drop.left = 1.1
      drop.big = 0.6 + Math.random() * 0.8
      drop.lands = false
      place(drop)
    }
    const spray = (rate: number, place: (drop: Drop) => void) => {
      owed.current += rate * seconds
      for (; owed.current >= 1; owed.current--) throwOne(place)
    }
    const about = (width: number) => (Math.random() - 0.5) * width
    for (const whose of ['own', 'partner'] as const) {
      const touch = touches[whose]
      if (tools[whose] !== 'shower' || touch.reach < 0.6) continue
      const far = aimOf(touch, aim).length()
      aim.divideScalar(far)
      spray(DROPS_PER_SECOND.shower, ({ at, speed }) => {
        const drop = all[(next.current - 1) % DROPS]
        speed
          .copy(aim)
          .multiplyScalar(SHOWER_SPEED)
          .add(spot.set(about(0.5), 0, about(0.5)))
        at.copy(touch.at)
          .addScaledVector(aim, HAND_TO_NOZZLE_M)
          .add(spot.set(about(0.08), about(0.02), about(0.08)))
        drop.lands = true
        drop.left = (far - HAND_TO_NOZZLE_M + 0.02) / SHOWER_SPEED
        // Not all of one frame in one place.
        at.addScaledVector(speed, Math.random() * seconds)
      })
      if (Math.random() < seconds * 9)
        ripple(touch.at.x + about(0.2), touch.at.z + about(0.2), 0.22)
    }
    const shakes = shakeNow()
    const runs = racingFor() !== null
    const wet = wetNow()
    const long = 0.35
    if (hand.body && wet > 0.1)
      spray(
        shakes > 0
          ? DROPS_PER_SECOND.shakes * shakes
          : (runs ? DROPS_PER_SECOND.runs : DROPS_PER_SECOND.drips) * wet,
        ({ at, speed }) => {
          const along = about(long * 2)
          at.set(
            catSpot.x + Math.sin(catSpot.turn) * along,
            catSpot.y + 0.26 + Math.random() * 0.2,
            catSpot.z + Math.cos(catSpot.turn) * along,
          )
          if (shakes > 0) {
            const way = Math.random() * Math.PI * 2
            const fast = 1 + Math.random() * 1.7
            speed.set(
              Math.cos(way) * fast,
              0.6 + Math.random() * 1.6,
              Math.sin(way) * fast,
            )
          } else if (runs) speed.set(about(0.8), about(0.8), about(0.8))
          else {
            // Off the belly.
            at.y = catSpot.y + 0.17
            speed.set(0, 0, 0)
          }
        },
      )
    // In it goes.
    const wasIn = isIn.current
    isIn.current = catSpot.on === 'tub'
    if (isIn.current && !wasIn && washNow()) splashAt(0.9, 70)
    // Paws that look for a hold throw some about.
    if (Math.random() < leavesNow() * seconds * 5) splashAt(0.45, 7)

    // The room is drawn less often while nothing in it changes.
    drops.current.visible = all.some(({ left }) => left > 0)
    if (!drops.current.visible) return
    for (const [index, drop] of all.entries()) {
      if (drop.left <= 0) {
        drops.current.setMatrixAt(index, NOWHERE)
        continue
      }
      drop.left -= seconds
      drop.speed.y -= GRAVITY * seconds
      drop.at.addScaledVector(drop.speed, seconds)
      const { x, y, z } = drop.at
      if (drop.lands && drop.left <= 0) burst(drop)
      else if (y < 0.01) drop.left = 0
      else if (y < WATER_HEIGHT_M && drop.speed.y < 0 && isOverWater(x, z)) {
        drop.left = 0
        if (washNow() && Math.random() < 0.3) ripple(x, z, 0.16 * drop.big)
      }
      const fast = drop.speed.length()
      turned.setFromUnitVectors(UP, spot.copy(drop.speed).normalize())
      const wide = 0.0021 * drop.big
      size.set(wide, wide * (1 + fast * 3.4), wide)
      drops.current.setMatrixAt(index, matrix.compose(drop.at, turned, size))
    }
    drops.current.instanceMatrix.needsUpdate = true

    /** Some of it jumps off the fur again, and the rest runs into it. */
    function burst(drop: Drop) {
      drop.lands = false
      if (Math.random() < 0.55) return
      drop.big *= 0.7
      drop.left = 0.1 + Math.random() * 0.25
      drop.speed.set(about(1.1), 0.25 + Math.random() * 0.7, about(1.1))
    }
    /** Up out of the water, around the pet. */
    function splashAt(high: number, count: number) {
      ripple(catSpot.x, catSpot.z, Math.min(1, high))
      for (let index = 0; index < count; index++)
        throwOne(({ at, speed }) => {
          const way = Math.random() * Math.PI * 2
          at.set(
            catSpot.x + Math.sin(way) * 0.16,
            WATER_HEIGHT_M + 0.02,
            catSpot.z + Math.cos(way) * 0.14,
          )
          speed.set(
            Math.sin(way) * high * (0.4 + Math.random() * 0.7),
            high * (1 + Math.random() * 1.2),
            Math.cos(way) * high * (0.3 + Math.random() * 0.6),
          )
        })
    }
  })
  return (
    <instancedMesh
      ref={drops}
      args={[undefined, undefined, DROPS]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial
        color="#e6f4f7"
        roughness={0.02}
        transparent
        opacity={0.5}
        depthWrite={false}
      />
    </instancedMesh>
  )
}

const PUDDLES = 150
/** Metres between two wet patches, and how long one stays, in seconds. */
const PUDDLE_EVERY_M = 0.24
const STAYS = 26

/** Where it has been. All of it. */
function Puddles() {
  const puddles = useRef<InstancedMesh>(null)
  /** One after the other, with the moment each was made. */
  const trail = useRef<Array<{ x: number; z: number; at: number }>>([])
  useFrame(({ clock }) => {
    if (!puddles.current) return
    const { current: made } = trail
    const now = clock.elapsedTime
    if (racingFor() !== null) {
      const { x, y, z } = catSpot
      const last = made.at(-1)
      if (
        y < 0.05 &&
        (!last || Math.hypot(last.x - x, last.z - z) > PUDDLE_EVERY_M)
      )
        made.push({ x, z, at: now })
      if (made.length > PUDDLES) made.shift()
    }
    puddles.current.visible = made.length > 0
    while (made.length && now - made[0].at > STAYS) made.shift()
    for (let index = 0; index < PUDDLES; index++) {
      const one = made.at(index)
      if (!one || index >= made.length) {
        puddles.current.setMatrixAt(index, NOWHERE)
        continue
      }
      const key = Math.round(one.at * 100)
      const left = 1 - (now - one.at) / STAYS
      const wide =
        (0.03 + 0.07 * scatter(key, 1) ** 2) * Math.min(1, left * 2.5)
      spot.set(
        one.x + (scatter(key, 2) - 0.5) * 0.16,
        0.034 + index * 0.00002,
        one.z + (scatter(key, 3) - 0.5) * 0.16,
      )
      size.set(wide * (0.8 + scatter(key, 4) * 0.5), wide, 1)
      puddles.current.setMatrixAt(index, matrix.compose(spot, lies, size))
    }
    puddles.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={puddles}
      args={[undefined, undefined, PUDDLES]}
      frustumCulled={false}
      receiveShadow
    >
      <circleGeometry args={[1, 20]} />
      <meshStandardMaterial
        color="#cfe6ec"
        transparent
        opacity={0.3}
        roughness={0.04}
        depthWrite={false}
      />
    </instancedMesh>
  )
}

/** What you hold over it. The towel lies on the pet instead. */
function InHand({ whose, tool }: { whose: Whose; tool: Tool | null }) {
  const thing = useRef<Group>(null)
  const turn = useMemo(() => new Quaternion(), [])
  useFrame(() => {
    if (!thing.current) return
    const touch = touches[whose]
    thing.current.visible = touch.reach > 0.4
    thing.current.position.copy(touch.at)
    thing.current.quaternion.slerp(
      turn.setFromUnitVectors(DOWN, aimOf(touch, spot).normalize()),
      0.3,
    )
  })
  if (tool === 'towel') return <Towel whose={whose} />
  if (tool !== 'shower') return null
  return (
    <group ref={thing} visible={false}>
      <ShowerHead />
    </group>
  )
}

const ShowerHead = () => (
  <group>
    <mesh position={[0, -0.07, 0]} castShadow>
      <cylinderGeometry args={[0.03, 0.07, 0.045, 28]} />
      <meshStandardMaterial color="#c9ccce" metalness={0.85} roughness={0.22} />
    </mesh>
    <mesh position={[0, -0.094, 0]}>
      <cylinderGeometry args={[0.063, 0.063, 0.004, 28]} />
      <meshStandardMaterial color="#3b3f42" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.02, -0.03]} rotation-x={-0.9} castShadow>
      <cylinderGeometry args={[0.013, 0.016, 0.13, 16]} />
      <meshStandardMaterial color="#c9ccce" metalness={0.85} roughness={0.22} />
    </mesh>
  </group>
)
