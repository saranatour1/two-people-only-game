import type { SaladStage } from '../../../../convex/lib/death'
import { Salad } from './salad'

/** On the kitchen counter, next to the fridge it should have been in. */
export default function Counter({ stage }: { stage: SaladStage }) {
  return (
    <group position={[1.68, 0.9, -4.56]} scale={1.15}>
      <Salad stage={stage} />
    </group>
  )
}
