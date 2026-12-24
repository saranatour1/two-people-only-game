import { isHere } from '../../../convex/lib/arrivals.ts'
import type { ArrivalId } from '../../../convex/lib/arrivals'
import { isParked } from '../../../convex/lib/parked.ts'
import type { Parked } from '../../../convex/lib/parked'
import type { Place } from '../world/levels'
import type { Additions, FeatureGame } from './feature'

/** These have parts of their own that wait, and look at `house.arrived` for it. */
type Partly = 'favours' | 'death' | 'police'
type Waits = Exclude<ArrivalId, Partly> | 'benefits' | 'tax'

/**
 * What shows of a feature that is parked or has not arrived yet, because the
 * game would miss it.
 */
const LEFT: Record<Parked | Waits, ReadonlyArray<keyof Additions>> = {
  // The window and the armchair are furniture. The hook itself leaves out the rest.
  air: ['spots', 'scenes', 'blocks', 'lookout'],
  benefits: [],
  doner: ['scenes', 'blocks'],
  driving: ['scenes', 'blocks'],
  family: ['scenes', 'blocks'],
  forum: [],
  heidepark: [],
  insurance: [],
  // The reward still arrives, and somebody should say where it came from.
  milestones: ['notice'],
  // Doors and signs of houses that are still there.
  museum: ['scenes', 'blocks'],
  offices: ['scenes', 'blocks'],
  // The Finanzamt. The hook itself leaves out the shoebox.
  tax: ['scenes'],
  tiergarten: ['scenes', 'blocks'],
  // What came of it, once somebody has dealt with a neighbour.
  trouble: ['scenes', 'blocks', 'notice'],
}
const canWait = (name: string): name is keyof typeof LEFT =>
  Object.hasOwn(LEFT, name)

/** The name of a feature that is switched off right now, or null. */
export const offName = (
  name: string,
  house: { arrived: ReadonlyArray<string> } | null,
) =>
  canWait(name) &&
  (isParked(name) || (house !== null && !isHere(house.arrived, name)))
    ? name
    : null

/**
 * A feature that is switched off, without its buttons, apps and pins. All of them stay while
 * something of yours is still under way in it, or while you are inside.
 */
export function park(
  name: keyof typeof LEFT,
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

/** What just arrived stands out on the map until somebody has been there. */
export const asNew = (added: Additions): Additions => ({
  ...added,
  pins: added.pins?.map((pin) => ({ ...pin, detail: 'New', strong: true })),
})

/** The rest have no queries of their own, or show in every place. */
const SLEEPY: ReadonlyArray<string> = ['benefits', 'offices']

/** Whether one that is off runs at all. Asleep, it asks the server nothing. */
export function isAwake(
  name: keyof typeof LEFT,
  game: Pick<FeatureGame, 'place'> & { house: { begun: Array<string> } },
): boolean {
  if (isInside(game) || game.house.begun.includes(name)) return true
  if (!isParked(name) && !SLEEPY.includes(name)) return true
  // What is left of them shows everywhere, or only in the town.
  if (name === 'air' || name === 'milestones') return true
  return game.place === 'town' && LEFT[name].length > 0
}
