import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Beer, wine and schnapps, and what they do to whoever drinks them. How drunk
 * somebody is follows from their last drink and the time since, so nothing runs
 * for it. All prices are whole euros.
 */

const MINUTE = 60_000

/** `strength` is how many beers it is worth. */
export const DRINKS = {
  beer: { name: 'Beer', strength: 1 },
  wine: { name: 'Wine', strength: 2 },
  schnapps: { name: 'Schnapps', strength: 2 },
} as const
export type DrinkId = keyof typeof DRINKS
export const DRINK_IDS = Object.keys(DRINKS) as Array<DrinkId>

/** What the supermarket sells, and the fridge keeps. See lib/kitchen.ts. */
const BOTTLED = ['beer', 'wine'] as const
export type BottledId = (typeof BOTTLED)[number]
export const isBottled = (id: string | null | undefined): id is BottledId =>
  BOTTLED.some((one) => one === id)

/** A made-up pub: "the crooked corner", because it is one. */
export const PUB = {
  name: 'Zum schiefen Eck',
  host: 'Hannes',
  hello: 'The house is crooked. You are not, yet.',
  enough: 'You have had enough. So has my floor.',
  /** In the middle of the counter, `turn` towards the guests. */
  x: 16.1,
  z: 74.2,
  turn: Math.PI / 2,
} as const
export const MENU: Record<DrinkId, { price: number; blurb: string }> = {
  beer: { price: 3, blurb: 'A small one. Nobody stays at one.' },
  wine: { price: 5, blurb: 'Red. That is all he knows about it.' },
  schnapps: { price: 4, blurb: 'Made of grain, and it tastes like it.' },
}
/** How close to the counter you have to be. Browsers report late. */
export const REACH = 7

/** One beer is gone after this long. */
export const BEER_MS = 2.5 * MINUTE
/** So many beers are as drunk as it gets, and nobody pours you another. */
export const ENOUGH = 4
/** From here on nobody lets you drive, which is after a single beer. */
const UNFIT = 0.5

const drinkerValidator = v.object({
  /** In beers, right after the last drink. */
  level: v.number(),
  at: v.number(),
})
export type Drinker = Infer<typeof drinkerValidator>

/** What a flat stores for drinks. Every field must be optional. */
export const home = v.object({
  players: v.optional(v.record(v.id('users'), drinkerValidator)),
})
/** A new flat does not make anyone sober. */
export const keeps = drinkerValidator

/** How many beers are still in there. */
export const levelOf = (drinker: Drinker | undefined | null, now: number) =>
  drinker
    ? Math.max(0, drinker.level - Math.max(0, now - drinker.at) / BEER_MS)
    : 0
/** How drunk that is, from 0 to 1. */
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

/** What it feels like, from the level after the drink. */
export function feels(level: number) {
  if (level < 1.5) return 'That was nice. Your knees are a little soft.'
  if (level < 3) return 'The floor has started to move.'
  if (level < ENOUGH) return 'Both of your left feet are in the way.'
  return 'There are two of everything. Walk slowly.'
}
