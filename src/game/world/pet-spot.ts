import type { Spot } from './spot'
import { SHARED_PLACES } from './levels'
import { catSpot } from './walker'

export const petSpot = (
  name: string,
  action: Pick<Spot, 'id' | 'label' | 'off' | 'reach' | 'run'>,
): Spot => ({
  ...action,
  get group() {
    return catSpot.on ?? 'pet'
  },
  get name() {
    const { on } = catSpot
    return on && on in SHARED_PLACES
      ? SHARED_PLACES[on as keyof typeof SHARED_PLACES].name
      : name
  },
  get x() {
    return catSpot.x
  },
  get z() {
    return catSpot.z
  },
  get y() {
    return catSpot.on === 'box' ? 0 : catSpot.y + 0.05
  },
  reach: action.reach ?? 1.2,
  first: true,
})
