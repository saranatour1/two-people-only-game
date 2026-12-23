import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { SaladStage } from '../../../../convex/lib/death'
import { Ball } from '../../world/parts'
import { Model } from '../../world/real'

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
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Grandma's bowl. The older it gets, the more it does by itself. */
export function Salad({ stage }: { stage: SaladStage }) {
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
      <Model name="bowl" scale={0.95} />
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
