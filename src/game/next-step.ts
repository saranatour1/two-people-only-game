import { FOODS, STARTING_NEEDS, findItem } from '../../convex/lib/catalog.ts'
import { whereFood } from './goals.ts'
import type { House, Me } from './types'
import type { Place } from './world/levels'
import type { Spot } from './world/spot'

export const FOOD_IS = {
  door: 'The food is by the front door.',
  fridge: 'There is food in the fridge.',
  cupboard: 'There is food in the kitchen cupboard.',
  pantry: 'There is food in the pantry.',
}

export type Step = {
  x: number
  z: number
  label: string
  detail?: string
  opens?: 'shop'
}

export function nextStep({
  home,
  place,
  carrying,
  parcels,
  away,
  atPost,
  spots,
}: {
  home: { me: Me; house: House } | null
  place: Place
  carrying: string | null
  parcels: Array<[string, number]>
  away: Readonly<Record<string, number>>
  atPost: ReadonlyArray<string>
  spots: Array<Spot>
}): Step | null {
  const at = (id: string, label: string, detail?: string): Step | null => {
    const spot = spots.find((one) => one.id === id)
    return spot ? { x: spot.x, z: spot.z, label, detail } : null
  }
  if (!home) return at('carrier', 'Open the carrier', 'Your pet is inside.')
  if (place !== 'flat') return null
  const { me, house } = home
  const { learned } = house
  const fed =
    house.needs.food.level !== STARTING_NEEDS.food ||
    learned.some(
      ({ itemId, verdict }) =>
        verdict !== 'no' && findItem(itemId)?.kind === 'food',
    )
  const played = house.needs.fun.level !== STARTING_NEEDS.fun
  if (fed && played) return null
  const { petName } = house
  if (carrying)
    return at('bowl', `Feed ${petName}`) ?? at('rug', `Play with ${petName}`)

  const isFood = (id: string) => findItem(id)?.kind === 'food'
  const open: Array<Step> = []
  if (!fed) {
    const eats = (parcels: ReadonlyArray<string>) =>
      whereFood({ learned, parcels, away: {} }) !== null
    const waiting = parcels.find(([itemId]) => eats([itemId]))
    const kept = whereFood({ learned, parcels: [], away })
    const coming =
      eats(atPost) || house.deliveries.some(({ itemId }) => isFood(itemId))
    const step = waiting
      ? at(`parcel-${waiting[0]}`, 'Pick up the food', FOOD_IS.door)
      : kept
        ? at(`kitchen-${kept}`, 'Get the food', FOOD_IS[kept])
        : !coming && house.wallet >= FOODS[0].price
          ? at('computer', 'Buy some food', 'Use the computer, or click here.')
          : null
    if (step)
      open.push(waiting || kept ? step : { ...step, opens: 'shop' as const })
  }
  if (!played) {
    const step =
      at('boxes', `Play with ${petName}`, 'There is a box in the kitchen.') ??
      at('trash', `Play with ${petName}`, 'Take the box out of the trash.')
    if (step) open.push(step)
  }
  const both = house.players.filter((player) => player.online && !player.shift)
  const turn = both.findIndex((player) => player._id === me._id)
  return open[Math.min(Math.max(turn, 0), open.length - 1)] ?? null
}
