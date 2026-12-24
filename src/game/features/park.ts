import { isHere } from '../../../convex/lib/arrivals.ts'
import type { ArrivalId } from '../../../convex/lib/arrivals'
import { isParked } from '../../../convex/lib/parked.ts'
import type { Parked } from '../../../convex/lib/parked'
import type { Place } from '../world/levels'
import type { Additions, FeatureGame } from './feature'

type Partly = 'favours' | 'death' | 'police'
type Waits = Exclude<ArrivalId, Partly> | 'benefits' | 'tax'

const LEFT: Record<Parked | Waits, ReadonlyArray<keyof Additions>> = {
  air: ['spots', 'scenes', 'blocks', 'lookout'],
  benefits: [],
  doner: ['scenes', 'blocks'],
  driving: ['scenes', 'blocks'],
  family: ['scenes', 'blocks'],
  forum: [],
  heidepark: [],
  insurance: [],
  museum: ['scenes', 'blocks'],
  offices: ['scenes', 'blocks'],
  tax: ['scenes'],
  tiergarten: ['scenes', 'blocks'],
  trouble: ['scenes', 'blocks', 'notice'],
}
const canWait = (name: string): name is keyof typeof LEFT =>
  Object.hasOwn(LEFT, name)

export const offName = (
  name: string,
  house: { arrived: ReadonlyArray<string> } | null,
) =>
  canWait(name) &&
  (isParked(name) || (house !== null && !isHere(house.arrived, name)))
    ? name
    : null

export function park(
  name: keyof typeof LEFT,
  added: Additions,
  isInside: boolean,
): Additions {
  if (added.pending || isInside) return added
  return Object.fromEntries(LEFT[name].map((key) => [key, added[key]]))
}

const OUR_PLACES: ReadonlyArray<Place> = [
  'flat',
  'stairs',
  'town',
  'jail',
  'store',
]
export const isInside = ({ place }: Pick<FeatureGame, 'place'>) =>
  !OUR_PLACES.includes(place)

export const asNew = (added: Additions): Additions => ({
  ...added,
  pins: added.pins?.map((pin) => ({ ...pin, detail: 'New', strong: true })),
})

const SLEEPY: ReadonlyArray<string> = ['benefits', 'offices']

export function isAwake(
  name: keyof typeof LEFT,
  game: Pick<FeatureGame, 'place'> & { house: { begun: Array<string> } },
): boolean {
  if (isInside(game) || game.house.begun.includes(name)) return true
  if (!isParked(name) && !SLEEPY.includes(name)) return true
  if (name === 'air') return true
  return game.place === 'town' && LEFT[name].length > 0
}
