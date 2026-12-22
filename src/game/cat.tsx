import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import type { Group } from 'three'
import type { House } from './types'

const FUR = '#e0893a'
const FUR_DARK = '#b8642a'
const WHITE = '#fff3e2'

type Mood =
  | 'loved'
  | 'ate'
  | 'refused'
  | 'played'
  | 'box'
  | 'hungry'
  | 'bored'
  | 'content'

/** Where the cat stands, which way it faces, and what it says. */
const SCENES: Record<
  Mood,
  { x: number; z: number; turn: number; says?: string }
> = {
  loved: { x: 1.35, z: 0.85, turn: 0.45, says: 'Finally.' },
  ate: { x: 1.35, z: 0.85, turn: 0.45, says: 'Acceptable.' },
  refused: { x: 0.7, z: 0.6, turn: -1.3, says: 'No.' },
  played: { x: -0.4, z: 1, turn: 0.6, says: 'Again!' },
  box: { x: -0.6, z: 1, turn: 0.6, says: 'Mine.' },
  hungry: { x: 1.2, z: 0.7, turn: 0.7, says: 'I have never been fed.' },
  bored: { x: -0.2, z: 0.9, turn: 0.9, says: 'Entertain me.' },
  content: { x: -0.2, z: 0.9, turn: 0.6 },
}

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

function useMood({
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

export function Cat({
  petName,
  ...state
}: Pick<House, 'petName' | 'lastReaction'> & {
  hungry: boolean
  bored: boolean
}) {
  const mood = useMood(state)
  const scene = SCENES[mood]
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const head = useRef<Group>(null)
  const tail = useRef<Group>(null)
  const [petted, setPetted] = useState(false)

  useEffect(() => {
    if (!petted) return
    const timer = setTimeout(() => setPetted(false), 1_800)
    return () => clearTimeout(timer)
  }, [petted])

  useFrame(({ clock }, delta) => {
    if (!root.current || !body.current || !head.current || !tail.current) return
    const step = Math.min(delta, 0.1)
    const time = calmMotion() ? 0 : clock.elapsedTime
    const { damp } = MathUtils

    root.current.position.x = damp(root.current.position.x, scene.x, 3, step)
    root.current.position.z = damp(root.current.position.z, scene.z, 3, step)
    root.current.rotation.y = damp(root.current.rotation.y, scene.turn, 4, step)
    root.current.position.y =
      mood === 'played' ? Math.abs(Math.sin(time * 6)) * 0.35 : 0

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

  const says = petted ? 'Prrr.' : scene.says

  return (
    <group
      ref={root}
      position={[scene.x, 0, scene.z]}
      rotation={[0, scene.turn, 0]}
    >
      {mood === 'box' && <OpenBox />}
      <group
        ref={body}
        onClick={(event) => {
          event.stopPropagation()
          setPetted(true)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <mesh position={[0, 0.42, -0.05]} scale={[0.36, 0.34, 0.56]} castShadow>
          <sphereGeometry args={[1, 32, 24]} />
          <meshStandardMaterial color={FUR} />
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
        ].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, 0, z]}>
            <mesh position={[0, 0.17, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.18, 6, 12]} />
              <meshStandardMaterial color={FUR} />
            </mesh>
            <mesh position={[0, 0.06, 0.04]} scale={[0.1, 0.07, 0.13]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color={WHITE} />
            </mesh>
          </group>
        ))}

        <group ref={tail} position={[0, 0.5, -0.55]}>
          <mesh castShadow>
            <tubeGeometry args={[TAIL, 32, 0.07, 12]} />
            <meshStandardMaterial color={FUR} />
          </mesh>
          <mesh position={TAIL_TIP} scale={[0.085, 0.13, 0.085]} castShadow>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial color={FUR_DARK} />
          </mesh>
        </group>

        <group ref={head} position={[0, 0.78, 0.48]}>
          <mesh scale={[0.32, 0.28, 0.28]} castShadow>
            <sphereGeometry args={[1, 32, 24]} />
            <meshStandardMaterial color={FUR} />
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
      {says && (
        <Html
          position={[0, 1.6, 0.4]}
          center
          zIndexRange={[5, 0]}
          className="pointer-events-none"
        >
          <p
            aria-label={`${petName} says: ${says}`}
            className="rounded-xl bg-card px-3 py-1.5 text-sm font-medium whitespace-nowrap text-card-foreground"
          >
            {says}
          </p>
        </Html>
      )}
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
