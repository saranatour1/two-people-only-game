import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import type { Group } from 'three'
import type { House } from '../types'
import {
  BowlIcon,
  BoxIcon,
  CheckIcon,
  CrossIcon,
  HeartIcon,
  PlayIcon,
} from '../ui/icons'
import { FLAT } from './levels'
import { catSpot } from './walker'

const FUR = '#e0893a'
const FUR_DARK = '#b8642a'
const WHITE = '#fff3e2'

export type Mood =
  | 'loved'
  | 'ate'
  | 'refused'
  | 'played'
  | 'box'
  | 'hungry'
  | 'bored'
  | 'content'

type Scene = {
  x: number
  z: number
  /** Height, for cats on beds. */
  y?: number
  turn: number
}
/** What the picture in the bubble shows, and what it means in words. */
type Thought = { means: string; Icon: ComponentType<{ className?: string }> }

const BESIDE_BOWL = { x: FLAT.bowl.x - 0.55, z: -2.2, turn: Math.PI / 2 }
const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

const SCENES: Record<Exclude<Mood, 'content'>, Scene & Thought> = {
  loved: { ...BESIDE_BOWL, means: 'loves it', Icon: HeartIcon },
  ate: { ...BESIDE_BOWL, means: 'will eat it', Icon: CheckIcon },
  refused: { x: 5, z: -0.2, turn: -0.9, means: 'refuses it', Icon: CrossIcon },
  played: { ...ON_RUG, means: 'loves this toy', Icon: HeartIcon },
  box: { ...ON_RUG, means: 'loves the box', Icon: BoxIcon },
  hungry: { ...BESIDE_BOWL, turn: 0.4, means: 'is hungry', Icon: BowlIcon },
  bored: { x: 4.6, z: 0.4, turn: 0.4, means: 'is bored', Icon: PlayIcon },
}

/** Places a content cat likes. It changes its mind twice a minute. */
const FAVOURITES: ReadonlyArray<Scene> = [
  { x: 4.4, z: 2.6, turn: 0.6 },
  { x: -5.2, z: 0.6, turn: 1.2 },
  { x: -5.7, z: -3.2, y: 0.6, turn: 0.9 },
  { x: -0.6, z: 0.6, turn: 0.4 },
  { x: 1.05, z: 2.75, y: 0.5, turn: 1.3 },
]
const MIND_CHANGES_MS = 30_000
// From the clock rather than at random, so both players see the same cat.
const favourite = () =>
  FAVOURITES[Math.floor(Date.now() / MIND_CHANGES_MS) % FAVOURITES.length]

function useFavourite() {
  const [place, setPlace] = useState(favourite)
  useEffect(() => {
    const timer = setInterval(() => setPlace(favourite()), 1_000)
    return () => clearInterval(timer)
  }, [])
  return place
}

const START: [number, number, number] = [FLAT.carrier.x, 0, FLAT.carrier.z]
const WALK_SPEED = 1.5
const SIZE = 0.6

const TAIL = new CatmullRomCurve3([
  new Vector3(0, 0, 0.05),
  new Vector3(0, 0.02, -0.22),
  new Vector3(0, 0.24, -0.42),
  new Vector3(0, 0.55, -0.42),
  new Vector3(0, 0.76, -0.3),
])
const TAIL_TIP = TAIL.getPoint(1)

const REACTION_MS = 7_000
const calmMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useMood({
  lastReaction,
  hungry,
  bored,
}: Pick<House, 'lastReaction'> & { hungry: boolean; bored: boolean }): Mood {
  // Only reactions that happen while we are watching get acted out.
  const [seenAt] = useState(lastReaction?.at)
  const [finishedAt, setFinishedAt] = useState(lastReaction?.at)
  const at = lastReaction?.at
  useEffect(() => {
    if (at === undefined || at === seenAt) return
    const timer = setTimeout(() => setFinishedAt(at), REACTION_MS)
    return () => clearTimeout(timer)
  }, [at, seenAt])

  if (lastReaction && lastReaction.at !== finishedAt) return lastReaction.kind
  if (hungry) return 'hungry'
  if (bored) return 'bored'
  // Once in a box, a cat stays in the box.
  return lastReaction?.kind === 'box' ? 'box' : 'content'
}

/** The picture over the cat's head, and what it means in words. */
export function thought(mood: Mood, petted: boolean) {
  if (petted) return { means: 'purrs', Icon: HeartIcon }
  return mood === 'content' ? null : SCENES[mood]
}

export function Cat({ mood, petted }: { mood: Mood; petted: boolean }) {
  const resting = useFavourite()
  const scene = mood === 'content' ? resting : SCENES[mood]
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const head = useRef<Group>(null)
  const tail = useRef<Group>(null)
  const legs = useRef<Array<Group | null>>([])

  useFrame(({ clock }, delta) => {
    if (!root.current || !body.current || !head.current || !tail.current) return
    const step = Math.min(delta, 0.1)
    const time = calmMotion() ? 0 : clock.elapsedTime
    const { damp } = MathUtils

    const at = root.current.position
    const dx = scene.x - at.x
    const dz = scene.z - at.z
    const distance = Math.hypot(dx, dz)
    const walking = distance > 0.04
    if (walking) {
      const stride = Math.min(distance, WALK_SPEED * step)
      at.x += (dx / distance) * stride
      at.z += (dz / distance) * stride
    }
    catSpot.x = at.x
    catSpot.z = at.z
    catSpot.y = at.y
    const facing = walking ? Math.atan2(dx, dz) : scene.turn
    const gap = MathUtils.euclideanModulo(
      facing - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, step * 8)
    const rest = distance < 0.9 ? (scene.y ?? 0) : 0
    const hop = mood === 'played' ? Math.abs(Math.sin(time * 6)) * 0.2 : 0
    at.y = damp(at.y, rest + hop, 9, step)
    legs.current.forEach((leg, index) => {
      if (!leg) return
      const swing = walking
        ? Math.sin(time * 12 + (index % 3 ? Math.PI : 0)) * 0.5
        : 0
      leg.rotation.x = damp(leg.rotation.x, swing, 12, step)
    })

    const breath = 1 + Math.sin(time * 2) * 0.015
    body.current.scale.set(1, breath, 1)
    body.current.position.y = damp(
      body.current.position.y,
      mood === 'box' ? 0.1 : 0,
      6,
      step,
    )

    const eating = mood === 'ate' || mood === 'loved'
    const headPitch = eating ? 0.75 + Math.sin(time * 9) * 0.16 : 0
    const headYaw =
      mood === 'refused'
        ? -0.7 + Math.sin(time * 5) * 0.25
        : Math.sin(time * 0.6) * 0.25
    head.current.rotation.x = damp(head.current.rotation.x, headPitch, 8, step)
    head.current.rotation.y = damp(head.current.rotation.y, headYaw, 8, step)
    head.current.rotation.z = damp(
      head.current.rotation.z,
      petted ? 0.35 : 0,
      8,
      step,
    )

    const tailSpeed = mood === 'refused' || mood === 'bored' ? 7 : 1.8
    tail.current.rotation.y = Math.sin(time * tailSpeed) * 0.5
  })

  return (
    <group ref={root} position={START} scale={SIZE}>
      {mood === 'box' && <OpenBox />}
      <group ref={body}>
        <mesh position={[0, 0.42, -0.05]} scale={[0.36, 0.34, 0.56]} castShadow>
          <sphereGeometry args={[1, 32, 24]} />
          <meshStandardMaterial color={FUR} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.42, 0.34]} scale={[0.24, 0.27, 0.2]}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
        {[-0.28, -0.06, 0.16].map((z) => (
          <mesh key={z} position={[0, 0.44, z]} scale={[1, 0.95, 1]}>
            <torusGeometry
              args={[0.335 - Math.abs(z + 0.05) * 0.16, 0.025, 8, 32, Math.PI]}
            />
            <meshStandardMaterial color={FUR_DARK} />
          </mesh>
        ))}
        {[
          [-0.18, 0.3],
          [0.18, 0.3],
          [-0.2, -0.36],
          [0.2, -0.36],
        ].map(([x, z], index) => (
          <group
            key={`${x}${z}`}
            ref={(leg) => {
              legs.current[index] = leg
            }}
            position={[x, 0.3, z]}
          >
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.18, 6, 12]} />
              <meshStandardMaterial color={FUR} roughness={0.95} />
            </mesh>
            <mesh position={[0, -0.24, 0.04]} scale={[0.1, 0.07, 0.13]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color={WHITE} />
            </mesh>
          </group>
        ))}

        <group ref={tail} position={[0, 0.5, -0.55]}>
          <mesh castShadow>
            <tubeGeometry args={[TAIL, 32, 0.07, 12]} />
            <meshStandardMaterial color={FUR} roughness={0.95} />
          </mesh>
          <mesh position={TAIL_TIP} scale={[0.085, 0.13, 0.085]} castShadow>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial color={FUR_DARK} />
          </mesh>
        </group>

        <group ref={head} position={[0, 0.78, 0.48]}>
          <mesh scale={[0.32, 0.28, 0.28]} castShadow>
            <sphereGeometry args={[1, 32, 24]} />
            <meshStandardMaterial color={FUR} roughness={0.95} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh
                position={[side * 0.18, 0.27, 0]}
                rotation={[0, 0, side * -0.25]}
                castShadow
              >
                <coneGeometry args={[0.1, 0.22, 4]} />
                <meshStandardMaterial color={FUR_DARK} />
              </mesh>
              <mesh
                position={[side * 0.12, 0.04, 0.235]}
                scale={[0.058, 0.068, 0.04]}
              >
                <sphereGeometry args={[1, 16, 16]} />
                <meshStandardMaterial color="#cfe07a" />
              </mesh>
              <mesh
                position={[side * 0.12, 0.04, 0.268]}
                scale={[0.02, 0.052, 0.016]}
              >
                <sphereGeometry args={[1, 12, 12]} />
                <meshStandardMaterial color="#12211f" />
              </mesh>
              <mesh
                position={[side * 0.06, -0.09, 0.24]}
                scale={[0.08, 0.06, 0.06]}
              >
                <sphereGeometry args={[1, 16, 12]} />
                <meshStandardMaterial color={WHITE} />
              </mesh>
              {[-0.12, 0.12].map((tilt) => (
                <mesh
                  key={tilt}
                  position={[side * 0.24, -0.08 + tilt * 0.2, 0.24]}
                  rotation={[0, side * -0.3, tilt * side]}
                >
                  <boxGeometry args={[0.26, 0.008, 0.008]} />
                  <meshStandardMaterial color={WHITE} />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[0, -0.045, 0.295]} scale={[0.032, 0.024, 0.02]}>
            <sphereGeometry args={[1, 12, 12]} />
            <meshStandardMaterial color="#c25b5b" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** An open box around the cat, sized so the head and shoulders stick out. */
function OpenBox() {
  const material = <meshStandardMaterial color="#c79a63" />
  return (
    <group>
      {[-0.52, 0.52].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.04, 0.52, 1.5]} />
            {material}
          </mesh>
          <mesh
            position={[Math.sign(x) * 0.15, 0.46, 0]}
            rotation={[0, 0, Math.sign(x) * -0.5]}
          >
            <boxGeometry args={[0.34, 0.03, 1.46]} />
            <meshStandardMaterial color="#b4874f" />
          </mesh>
        </group>
      ))}
      {[-0.75, 0.75].map((z) => (
        <mesh key={z} position={[0, 0.26, z]} castShadow receiveShadow>
          <boxGeometry args={[1.08, 0.52, 0.04]} />
          {material}
        </mesh>
      ))}
    </group>
  )
}
