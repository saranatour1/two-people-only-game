import type { Spot } from './spot'
import { SHARED_PLACES } from './levels'
import { catSpot } from './walker'

/**
 * Something to do with the pet at home. Its place is read when it is needed,
 * because the pet walks about on its own. Leave it out while `petAt` is not the
 * flat or a lap: the pet is not drawn then, and its last place stays behind.
 *
 * On the bed or the sofa it shares the button with them, or the nearer of the
 * two would take the key from the other.
 */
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
  // Below its feet, so that you see its face.
  get y() {
    // In a box, that is in front of the box.
    return catSpot.on === 'box' ? 0 : catSpot.y + 0.05
  },
  reach: action.reach ?? 1.2,
  first: true,
})
