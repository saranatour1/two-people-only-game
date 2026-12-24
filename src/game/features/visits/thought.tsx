import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { useRef } from 'react'
import type { Group } from 'three'
import type { thought } from '../../world/mood'
import { catSpot } from '../../world/walker'

/** What the pet of the neighbours thinks, over its head. */
export function Thought({
  thinks,
}: {
  thinks: ReturnType<typeof thought> | null
}) {
  const over = useRef<Group>(null)
  useFrame(() =>
    over.current?.position.set(catSpot.x, catSpot.y + catSpot.top, catSpot.z),
  )
  return (
    <group ref={over}>
      {thinks && (
        <Html center zIndexRange={[5, 5]} style={{ pointerEvents: 'none' }}>
          <p
            role="img"
            aria-label={thinks.means}
            className="grid size-11 place-items-center rounded-full bg-card text-card-foreground shadow-md"
          >
            <thinks.Icon className="size-6" />
          </p>
        </Html>
      )}
    </group>
  )
}
