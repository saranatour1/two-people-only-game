import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { isFull } from '../../../../convex/lib/bowl'
import type { Bowl } from '../../../../convex/lib/bowl'
import { Salad } from './salad'

/** On the kitchen counter, next to the fridge it should have been in. */
export default function Counter({
  bowl,
  isInSink,
}: {
  bowl: Bowl
  isInSink: () => boolean
}) {
  const place = useRef<Group>(null)
  useFrame(() => {
    if (place.current) place.current.visible = !isInSink()
  })
  return (
    <group ref={place} position={[1.68, 0.9, -4.56]} scale={1.15}>
      <Salad stage={isFull(bowl) ? bowl : 'none'} left={bowl === 'dirty'} />
    </group>
  )
}
