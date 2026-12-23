import type { Spot } from './spot'
import { catSpot } from './walker'

/**
 * Something to do with the pet at home. Its place is read when it is needed,
 * because the pet walks about on its own.
 */
export const petSpot = (
  name: string,
  action: Pick<Spot, 'id' | 'label' | 'run'>,
): Spot => ({
  ...action,
  group: 'pet',
  name,
  get x() {
    return catSpot.x
  },
  get z() {
    return catSpot.z
  },
  y: 0.05,
  reach: 0.95,
})
