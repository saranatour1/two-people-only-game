import type { Parked } from '../../../convex/lib/parked'
import type { Additions } from './feature'

/** What is left of a parked feature, because the game would miss it. */
const LEFT: Record<Parked, ReadonlyArray<keyof Additions>> = {
  // The window and the armchair are furniture. The hook itself leaves out the rest.
  air: ['spots', 'scenes', 'blocks', 'lookout'],
  benefits: [],
  forum: [],
  insurance: [],
  // The reward still arrives, and somebody should say where it came from.
  milestones: ['notice'],
  // Doors and signs of houses that are still there.
  museum: ['scenes', 'blocks'],
  offices: ['scenes', 'blocks'],
  tax: [],
}

/**
 * A parked feature without its buttons, apps and pins. All of them stay while
 * something of yours is still under way in it, or while you are inside.
 */
export function park(
  name: Parked,
  added: Additions,
  isInside: boolean,
): Additions {
  if (added.pending || isInside) return added
  return Object.fromEntries(LEFT[name].map((key) => [key, added[key]]))
}
