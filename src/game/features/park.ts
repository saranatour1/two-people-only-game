import type { Parked } from '../../../convex/lib/parked'
import type { Place } from '../world/levels'
import type { Additions, FeatureGame } from './feature'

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

/** Whoever is anywhere else, such as in an office, needs a way out of there. */
const OUR_PLACES: ReadonlyArray<Place> = [
  'flat',
  'stairs',
  'town',
  'jail',
  'store',
]
export const isInside = ({ place }: Pick<FeatureGame, 'place'>) =>
  !OUR_PLACES.includes(place)

/** Whether a parked feature runs at all. Without it, it asks the server nothing. */
export function isAwake(
  name: Parked,
  game: Pick<FeatureGame, 'place'> & { house: { begun: Array<string> } },
): boolean {
  if (isInside(game) || game.house.begun.includes(name)) return true
  // What is left of them shows everywhere, or only in the town.
  if (name === 'air' || name === 'milestones') return true
  return game.place === 'town' && LEFT[name].length > 0
}
