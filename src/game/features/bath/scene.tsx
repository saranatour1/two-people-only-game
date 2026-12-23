import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  DoubleSide,
  MathUtils,
  Matrix4,
  PlaneGeometry,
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
import type { Whose } from '../../world/touch'
import { catSpot } from '../../world/walker'
import { hand } from '../care/hand'
import { racingFor, shakeNow, washNow, wetNow } from './pet'
import { WATER } from './places'
import { Tub } from './tub'

const matrix = new Matrix4()
const spot = new Vector3()
const size = new Vector3()
const still = new Quaternion()
const lies = new Quaternion().setFromAxisAngle(
  new Vector3(1, 0, 0),
  -Math.PI / 2,
)
const UP = new Vector3(0, 1, 0)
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

/** Only while there is a bath, and warm, whatever the pet says. */
function Water() {
  const water = useRef<Mesh>(null)
  useFrame(({ clock }, delta) => {
    if (!water.current) return
    const wash = washNow()
    const goal = wash ? WATER + (wash.out ? -0.05 : 0) : 0.06
    const { position } = water.current
    position.y = MathUtils.damp(position.y, goal, 1.6, Math.min(delta, 0.1))
    water.current.visible = position.y > 0.09
    // It never lies quite still.
    water.current.rotation.x =
      -Math.PI / 2 + Math.sin(clock.elapsedTime * 1.7) * 0.004
  })
  return (
    <mesh
      ref={water}
      rotation-x={-Math.PI / 2}
      position-y={0.06}
      scale={[0.63, 0.335, 1]}
      receiveShadow
    >
      <circleGeometry args={[1, 64]} />
      <meshStandardMaterial
        color="#a9cfd2"
        transparent
        opacity={0.62}
        roughness={0.08}
        metalness={0.1}
      />
    </mesh>
  )
}

/** Different in size and place, and the same in every browser. */
const scatter = (index: number, of: number) => {
  const value = Math.sin(index * 127.1 + of * 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** How wide the water is, on either side of its middle, in metres. */
const WIDE = { x: 0.61, z: 0.32 }
/** Bubbles that rise from it, how fast, and how far. */
const BUBBLES = 14
const RISES = { every: 4.5, high: 0.75 }

/** Lather on the water, and a few bubbles over it. What is on the coat is part of the pet. */
function Foam() {
  const lather = useRef<Mesh>(null)
  const bubbles = useRef<InstancedMesh>(null)
  const { geometry, material, soap } = useMemo(() => {
    const soap = { value: 0 }
    const geometry = new RingGeometry(0.001, 1, 96, 40).rotateX(-Math.PI / 2)
    geometry.scale(WIDE.x, 1, WIDE.z)
    const { position } = geometry.attributes
    const holds = new Float32Array(position.count)
    for (let index = 0; index < position.count; index++) {
      const out = Math.hypot(
        position.getX(index) / WIDE.x,
        position.getZ(index) / WIDE.z,
      )
      holds[index] = 1 - MathUtils.smoothstep(out, 0.9, 1)
    }
    geometry.setAttribute('holds', new BufferAttribute(holds, 1))
    geometry.setAttribute('rest', position.clone())
    const material = makeLather(soap, { least: 0.004, most: 0.034 })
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
      WATER + Math.sin(clock.elapsedTime * 1.7) * 0.002
    bubbles.current.visible = shows
    if (!shows) return
    for (let index = 0; index < BUBBLES; index++) {
      const time = clock.elapsedTime / RISES.every + scatter(index, 1)
      const share = time % 1
      const turn = Math.floor(time) * BUBBLES + index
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
        Math.cos(way) * out * WIDE.x + sways,
        WATER + 0.02 + share * RISES.high * (0.6 + 0.4 * scatter(turn, 5)),
        Math.sin(way) * out * WIDE.z,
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
        args={[undefined, undefined, BUBBLES]}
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

const DROPS = 420
/** Drops a second out of the shower, off a pet that shakes and off one that runs. */
const FALLS = { shower: 320, shakes: 260, runs: 45, drips: 7 }
const GRAVITY = 6

type Drop = { at: Vector3; speed: Vector3; left: number; big: number }

function Drops({ tools }: { tools: Record<Whose, Tool | null> }) {
  const drops = useRef<InstancedMesh>(null)
  const all = useMemo<Array<Drop>>(
    () =>
      Array.from({ length: DROPS }, () => ({
        at: new Vector3(),
        speed: new Vector3(),
        left: 0,
        big: 1,
      })),
    [],
  )
  const next = useRef(0)
  const owed = useRef(0)
  const turned = useMemo(() => new Quaternion(), [])
  useFrame((_, delta) => {
    if (!drops.current) return
    const seconds = Math.min(delta, 0.1)
    const spray = (
      rate: number,
      place: (drop: Drop) => void,
      most = Infinity,
    ) => {
      owed.current += rate * seconds
      for (let count = 0; owed.current >= 1 && count < most; count++) {
        owed.current--
        const drop = all[next.current++ % DROPS]
        drop.left = 1.1
        drop.big = 0.6 + Math.random() * 0.8
        place(drop)
      }
    }
    const about = (width: number) => (Math.random() - 0.5) * width
    for (const whose of ['own', 'partner'] as const) {
      const touch = touches[whose]
      if (tools[whose] !== 'shower' || touch.reach < 0.6) continue
      spray(FALLS.shower, ({ at, speed }) => {
        at.copy(touch.at)
        at.x += about(0.09)
        at.y -= 0.1 + Math.random() * 0.04
        at.z += about(0.09)
        speed.set(about(0.45), -1.7, about(0.45))
      })
    }
    const shakes = shakeNow()
    const runs = racingFor() !== null
    const wet = wetNow()
    const long = 0.35
    if (hand.body && wet > 0.1)
      spray(
        shakes > 0 ? FALLS.shakes * shakes : runs ? FALLS.runs : FALLS.drips,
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
          } else speed.set(about(0.8), about(0.8), about(0.8))
        },
      )
    else owed.current = 0
    for (const [index, drop] of all.entries()) {
      if (drop.left <= 0) {
        drops.current.setMatrixAt(index, NOWHERE)
        continue
      }
      drop.left -= seconds
      drop.speed.y -= GRAVITY * seconds
      drop.at.addScaledVector(drop.speed, seconds)
      if (drop.at.y < 0.01) drop.left = 0
      const fast = drop.speed.length()
      turned.setFromUnitVectors(UP, spot.copy(drop.speed).normalize())
      const wide = 0.0032 * drop.big
      size.set(wide, wide * (1 + fast * 2.2), wide)
      drops.current.setMatrixAt(index, matrix.compose(drop.at, turned, size))
    }
    drops.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={drops}
      args={[undefined, undefined, DROPS]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial
        color="#dff1f5"
        roughness={0.05}
        transparent
        opacity={0.75}
      />
    </instancedMesh>
  )
}

const PUDDLES = 150
/** Metres between two wet patches, and how long one stays, in seconds. */
const EVERY = 0.24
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
      if (y < 0.05 && (!last || Math.hypot(last.x - x, last.z - z) > EVERY))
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

/** What you hold over it, or rub it with. */
function InHand({ whose, tool }: { whose: Whose; tool: Tool | null }) {
  const thing = useRef<Group>(null)
  const turn = useMemo(() => new Quaternion(), [])
  useFrame(() => {
    if (!thing.current) return
    const { at, out, reach } = touches[whose]
    thing.current.visible = reach > 0.4
    thing.current.position.copy(at)
    if (tool === 'towel') {
      thing.current.position.addScaledVector(out, 0.004)
      thing.current.quaternion.slerp(turn.setFromUnitVectors(UP, out), 0.4)
    } else thing.current.quaternion.identity()
  })
  if (tool !== 'shower' && tool !== 'towel') return null
  return (
    <group ref={thing} visible={false}>
      {tool === 'shower' ? <ShowerHead /> : <Towel />}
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

/** Over the whole hand, down to the fur, with its corners hanging down. */
function Towel() {
  const cloth = useMemo(() => {
    const made = new PlaneGeometry(0.48, 0.48, 28, 28).rotateX(-Math.PI / 2)
    const { position } = made.attributes
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index)
      const z = position.getZ(index)
      const out = Math.hypot(x, z)
      // Flat over the back of the hand, and only then down.
      const falls = Math.max(0, out - 0.135)
      const folds = 1 + Math.sin(Math.atan2(z, x) * 9) * 0.25
      const narrow = out ? (out - falls * (1 - 0.55 * folds)) / out : 1
      position.setXYZ(index, x * narrow, 0.084 - falls * 0.9, z * narrow)
    }
    made.computeVertexNormals()
    return made
  }, [])
  useEffect(() => () => cloth.dispose(), [cloth])
  return (
    <mesh geometry={cloth} castShadow receiveShadow>
      <meshStandardMaterial color="#d9826b" roughness={1} side={DoubleSide} />
    </mesh>
  )
}
