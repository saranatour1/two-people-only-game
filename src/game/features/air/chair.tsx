import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import { Model, preload } from '../../world/real'
import { mover, standAt, strike, walker } from '../../world/walker'
import { CHAIR, CHAIR_PUSHED_M, holdAt } from './places'
import type { ChairIs } from './places'
import { scrape } from './sound'

preload(['armchair'], [])

/** Seconds to get hold of it, and to get it there. */
const GRABS_CHAIR_FOR_S = 0.3
export const PUSH = 1.7
/** The rug under it is this thick. */
const RUG_THICKNESS_M = 0.01
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const { lerp } = MathUtils

function between(share: number) {
  const { front, aside } = CHAIR
  return {
    x: lerp(front.x, aside.x, share),
    z: lerp(front.z, aside.z, share),
    turn: lerp(front.turn, aside.turn, share),
  }
}

/** The armchair, wherever it stands, and on the way there. */
export function Armchair({
  stands,
  mine,
}: {
  stands: ChairIs
  /** You are the one who moved it last. */
  mine: boolean
}) {
  const chair = useRef<Group>(null)
  const share = useRef(stands === 'aside' ? 1 : 0)
  const goal = stands === 'aside' ? 1 : 0
  const push = useRef<{
    seconds: number
    from: number
    /** Where you were when you got hold of it. Null when it was not you. */
    you: { x: number; z: number; turn: number } | null
  }>(null)

  const last = useRef(goal)
  useEffect(() => {
    if (last.current === goal) return
    last.current = goal
    if (calm()) {
      share.current = goal
      return
    }
    push.current = {
      seconds: 0,
      from: share.current,
      you: mine ? { x: walker.x, z: walker.z, turn: walker.turn } : null,
    }
    if (mine) strike('push')
    scrape(PUSH + GRABS_CHAIR_FOR_S)
  }, [goal, mine])
  // Whoever is called away lets go of it.
  useEffect(
    () => () => {
      if (push.current?.you) strike(null)
    },
    [],
  )

  useFrame((_, delta) => {
    const now = push.current
    if (now) {
      now.seconds += Math.min(delta, 0.1)
      const before = share.current
      // Heavy: slow to start, and slow to stop.
      const way = MathUtils.smoothstep(now.seconds - GRABS_CHAIR_FOR_S, 0, PUSH)
      share.current = lerp(now.from, goal, way)
      if (now.you) {
        const held = Math.min(1, now.seconds / GRABS_CHAIR_FOR_S)
        const at = holdAt(between(share.current))
        const turn =
          at.turn +
          Math.PI * 2 * Math.round((now.you.turn - at.turn) / (Math.PI * 2))
        walker.x = lerp(now.you.x, at.x, held)
        walker.z = lerp(now.you.z, at.z, held)
        walker.turn = lerp(now.you.turn, turn, held)
        mover.speed =
          (Math.abs(share.current - before) * CHAIR_PUSHED_M) /
          Math.max(delta, 0.001)
      }
      if (now.seconds >= GRABS_CHAIR_FOR_S + PUSH) {
        if (now.you) {
          standAt(walker)
          strike(null)
        }
        push.current = null
      }
    }
    if (!chair.current) return
    const { x, z, turn } = between(share.current)
    chair.current.position.set(x, RUG_THICKNESS_M, z)
    // It wobbles on its foot while somebody drags it.
    const shake = push.current ? Math.sin(push.current.seconds * 31) * 0.012 : 0
    chair.current.rotation.set(0, turn + shake, 0)
  })
  return (
    <group ref={chair}>
      <Model name="armchair" />
    </group>
  )
}
