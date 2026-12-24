import { useFrame } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import { WATERS, wardenAt } from '../../../../convex/lib/fishing'
import type { Water } from '../../../../convex/lib/fishing'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { serverNow } from '../../clock'
import { watcher } from '../../outdoors/viewer'
import { Person } from '../../world/person'
import { Dog } from '../people/crowd'

const LOOK: Look = {
  ...inOriginalColors('beanie', 'vest'),
  top: 'olive',
  bottom: 'brown',
  glasses: 'square',
}
/** Metres from which he is drawn, and up to which he stays. */
const WARDEN_APPEARS_WITHIN_M = 55
const VANISH = 65

/** The water that he walks along right now and that you can see, if any. */
function useNearest(flat: string) {
  const [id, setId] = useState<Water['id'] | null>(null)
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    const you = watcher()
    const next = WATERS.find((water) => {
      const at = wardenAt(flat, water, serverNow())
      const least = water.id === id ? VANISH : WARDEN_APPEARS_WITHIN_M
      return at && Math.hypot(at.x - you.x, at.z - you.z) < least
    })
    if ((next?.id ?? null) !== id) setId(next?.id ?? null)
  })
  return WATERS.find((water) => water.id === id)
}

/** The man with the dachshund, on his way along the water. */
export function Warden({ flat }: { flat: string }) {
  const water = useNearest(flat)
  return water ? (
    <Suspense>
      <Walks key={water.id} flat={flat} water={water} />
    </Suspense>
  ) : null
}

function Walks({ flat, water }: { flat: string; water: Water }) {
  const [first] = water.beat.comes
  const last = useRef({ x: first[0], z: first[1], turn: 0, speed: 0 })
  const count = useRef(0)
  const now = () => {
    const at = wardenAt(flat, water, serverNow())
    // Until somebody notices that he is gone, he stands where he was.
    if (at) last.current = at
    else last.current.speed = 0
    return {
      ...last.current,
      checks: at?.checks ?? false,
      round: at?.round ?? 0,
    }
  }
  return (
    <>
      <Person
        look={LOOK}
        carrying={null}
        motion={() => {
          const { x, z, turn, speed, checks, round } = now()
          count.current = round
          return {
            x,
            z,
            turn,
            speed,
            crouching: false,
            doing: checks ? { id: 'point', count: -1 - round } : null,
          }
        }}
      />
      <Dog
        look="black-dachshund"
        of={() => {
          const at = now()
          return { ...at, facing: at.turn }
        }}
      />
    </>
  )
}
