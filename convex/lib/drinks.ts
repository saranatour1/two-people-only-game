import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { BottleId } from './sleep'

const MINUTE = 60_000

export const DRINKS = {
  beer: { name: 'Beer', strength: 1 },
  wine: { name: 'Wine', strength: 2 },
  schnapps: { name: 'Schnapps', strength: 2 },
} as const
export type DrinkId = keyof typeof DRINKS
export const DRINK_IDS = Object.keys(DRINKS) as Array<DrinkId>

const BOTTLED = ['beer', 'wine'] as const
export type BottledId = (typeof BOTTLED)[number]
export const isBottled = (id: string | null | undefined): id is BottledId =>
  BOTTLED.some((one) => one === id)

export const EMPTY_OF: Readonly<Record<BottledId, BottleId | null>> = {
  beer: 'beer',
  wine: null,
}

export const PUB = {
  name: 'Zum schiefen Eck',
  host: 'Hannes',
  hello: 'The house is crooked. You are not, yet.',
  enough: 'You have had enough. So has my floor.',
  x: 16.1,
  z: 74.2,
  turn: Math.PI / 2,
} as const
export const MENU: Record<DrinkId, { price: number; blurb: string }> = {
  beer: { price: 3, blurb: 'A small one. Nobody stays at one.' },
  wine: { price: 5, blurb: 'Red. That is all he knows about it.' },
  schnapps: { price: 4, blurb: 'Made of grain, and it tastes like it.' },
}
export const REACH = 7
export const isAtCounter = (
  spot: { place: string; x: number; z: number } | undefined,
) =>
  spot?.place === 'town' && Math.hypot(spot.x - PUB.x, spot.z - PUB.z) <= REACH

export const BEER_MS = 2.5 * MINUTE
export const ENOUGH = 4
const UNFIT = 0.5

const drinkerValidator = v.object({
  level: v.number(),
  at: v.number(),
})
export type Drinker = Infer<typeof drinkerValidator>

export const home = v.object({
  players: v.optional(v.record(v.id('users'), drinkerValidator)),
})
export const keeps = drinkerValidator

export const levelOf = (drinker: Drinker | undefined | null, now: number) =>
  drinker
    ? Math.max(0, drinker.level - Math.max(0, now - drinker.at) / BEER_MS)
    : 0
export const drunkOf = (drinker: Drinker | undefined | null, now: number) =>
  Math.min(1, levelOf(drinker, now) / ENOUGH)
export const soberIn = (drinker: Drinker | undefined | null, now: number) =>
  levelOf(drinker, now) * BEER_MS

export const hadEnough = (drinker: Drinker | undefined | null, now: number) =>
  levelOf(drinker, now) >= ENOUGH
export const canDrive = (drinker: Drinker | undefined | null, now: number) =>
  levelOf(drinker, now) < UNFIT

export const afterDrink = (
  drinker: Drinker | undefined | null,
  id: DrinkId,
  now: number,
): Drinker => ({
  level: levelOf(drinker, now) + DRINKS[id].strength,
  at: now,
})

export function feels(level: number) {
  if (level < 1.5) return 'That was nice. Your knees are a little soft.'
  if (level < 3) return 'The floor has started to move.'
  if (level < ENOUGH) return 'Both of your left feet are in the way.'
  return 'There are two of everything. Walk slowly.'
}
