import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { DoubleSide, Vector2 } from 'three'
import type { Group } from 'three'
import type { SaladStage } from '../../../../convex/lib/death'
import { Ball } from '../../world/parts'

const PIECES = Array.from({ length: 16 }, (_, index) => {
  const angle = index * 2.4
  const out = 0.026 * Math.sqrt(index)
  return {
    x: Math.cos(angle) * out,
    y: 0.083 - out * 0.22,
    z: Math.sin(angle) * out,
  }
})
/** Potatoes, mayonnaise, and what became of them. */
const COLORS: Record<Exclude<SaladStage, 'none'>, ReadonlyArray<string>> = {
  fresh: ['#f1dd8c', '#f7efc9', '#ecd277', '#8fae4a'],
  smelly: ['#a8924e', '#b3ab86', '#8d7a3f', '#6f8f86'],
  alive: ['#7f9a5a', '#a9b48a', '#5f7f56', '#c9d0b4'],
}
/** What sticks to the bowl, with a little mustard and some chives. */
const LEFTOVERS_IN_BOWL = ['#d3a63a', '#7f9f3c', '#e2cf8a', '#b98a34']
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** From the foot over the rim to the middle: how wide, and how high. */
const BOWL_OUTLINE = [
  [0.05, 0],
  [0.056, 0.004],
  [0.088, 0.022],
  [0.113, 0.052],
  [0.124, 0.084],
  [0.12, 0.084],
  [0.108, 0.054],
  [0.082, 0.027],
  [0.046, 0.013],
  [0, 0.011],
].map(([x, y]) => new Vector2(x, y))
const BLUE = '#2f5d94'

/** White with a blue rim, like everybody's grandma has. */
const Enamel = () => (
  <group>
    <mesh castShadow receiveShadow>
      <latheGeometry args={[BOWL_OUTLINE, 48]} />
      <meshStandardMaterial
        color="#f4f3ec"
        roughness={0.25}
        side={DoubleSide}
      />
    </mesh>
    {[
      { y: 0.084, radius: 0.122, thick: 0.0042 },
      { y: 0.066, radius: 0.1175, thick: 0.0016 },
    ].map(({ y, radius, thick }) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, thick, 8, 48]} />
        <meshStandardMaterial color={BLUE} roughness={0.3} />
      </mesh>
    ))}
  </group>
)

/** Grandma's bowl. The older it gets, the more it does by itself. */
export function Salad({
  stage,
  left = false,
}: {
  stage: SaladStage
  /** Eaten, and not washed up yet. */
  left?: boolean
}) {
  const heap = useRef<Group>(null)
  const flies = useRef<Group>(null)
  const alive = stage === 'alive'
  useFrame(({ clock: { elapsedTime: time } }) => {
    if (calm()) return
    if (heap.current && alive) {
      const breath = Math.sin(time * 1.7) * 0.07
      heap.current.scale.set(1 - breath / 2, 1.15 + breath, 1 - breath / 2)
    }
    flies.current?.children.forEach((fly, index) => {
      const angle = time * (2.6 + index * 0.7) + index * 2
      fly.position.set(
        Math.cos(angle) * (0.13 + index * 0.02),
        0.2 + Math.sin(time * 5 + index) * 0.04,
        Math.sin(angle * 1.3) * 0.13,
      )
    })
  })
  return (
    <group>
      <Enamel />
      {left &&
        PIECES.slice(0, 11).map(({ x, z }, index) => (
          <Ball
            key={index}
            at={[x * 1.1, 0.014 + (x * x + z * z) * 2, z * 1.1]}
            size={[0.012, 0.004, 0.009]}
            color={LEFTOVERS_IN_BOWL[index % 4]}
            rough={0.5}
          />
        ))}
      {stage !== 'none' && (
        <group ref={heap} key={stage}>
          {PIECES.map(({ x, y, z }, index) => (
            <Ball
              key={index}
              at={[x, y, z]}
              size={[0.03, 0.022, 0.026]}
              color={COLORS[stage][index % 4]}
              rough={alive ? 1 : 0.5}
            />
          ))}
        </group>
      )}
      {(alive || stage === 'smelly') && (
        <group ref={flies}>
          {Array.from({ length: alive ? 4 : 2 }, (_, index) => (
            <Ball
              key={index}
              at={[0.13, 0.2, index * 0.05]}
              size={0.006}
              color="#17191b"
            />
          ))}
        </group>
      )}
    </group>
  )
}

export const HeldBowl = () => <Salad stage="none" />
