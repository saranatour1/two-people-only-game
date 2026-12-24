import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * The döner shops: what you can order, what it does for you and the stamp card.
 * All prices are whole euros.
 */

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const BREADS = {
  bread: { name: 'In bread', german: 'im Brot', price: 7 },
  wrap: { name: 'Rolled', german: 'Dürüm', price: 8 },
  box: { name: 'In a box', german: 'Box', price: 6 },
} as const
export const FILLINGS = {
  veal: { name: 'Veal' },
  chicken: { name: 'Chicken' },
  falafel: { name: 'Falafel' },
} as const
export const SAUCES = {
  herb: { name: 'Herb' },
  garlic: { name: 'Garlic' },
  hot: { name: 'Hot' },
} as const
export type BreadId = keyof typeof BREADS
export type FillingId = keyof typeof FILLINGS
export type SauceId = keyof typeof SAUCES
export const idsOf = <Id extends string>(all: Record<Id, unknown>) =>
  Object.keys(all) as Array<Id>

type Shop = {
  name: string
  /** Who stands behind the counter. */
  host: string
  /** What they say when you walk up. */
  hello: string
  /** On top for one more euro, and only here. */
  extra: string
  /** In the middle of the front, `turn` towards the customers. */
  x: number
  z: number
  turn: number
}
/** Made-up names, like those of all the shops in town. */
export const SHOPS = {
  torque: {
    name: 'Drehmoment',
    host: 'Filiz',
    hello: 'It means torque. The sign maker did not laugh either.',
    extra: 'Grilled vegetables',
    x: 27.05,
    z: 79.4,
    turn: -Math.PI / 2,
  },
  daughters: {
    name: 'Spieß & Töchter',
    host: 'Derya',
    hello: 'My sister has the day off. She says I do.',
    extra: 'Crumbled feta',
    x: -28,
    z: 29.6,
    turn: 0.58,
  },
  platform: {
    name: 'Gleis Döner',
    host: 'Ole',
    hello: 'The train is late. The döner is not.',
    extra: 'Chips inside',
    x: -595.1,
    z: 247.15,
    turn: -0.26,
  },
} as const satisfies Record<string, Shop>
export type ShopId = keyof typeof SHOPS
export const SHOP_IDS = idsOf(SHOPS)
export const EXTRA_PRICE = 1

/** So many stamps, and the next one is free. Both of you fill one card. */
export const STAMPS_FOR_FREE_ONE = 10
export const WARM_MS = 10 * MINUTE
/** Nobody can eat two of these one after the other. */
export const TOO_FULL_FOR_MS = 20 * MINUTE
/** Eating within this time of each other, side by side, counts as together. */
export const ATE_TOGETHER_WITHIN_MS = 90 * SECOND
/** How close to the counter you have to be. Browsers report late. */
export const COUNTER_REACH_M = 7
/** And to each other, in metres. */
export const SIDE_BY_SIDE_M = 5
export const WARM = { energy: 20, health: 20 } as const
export const COLD = { energy: 10, health: 8 } as const
/** What a meal together takes off your anger at each other. */
export const MEAL_EASES_ANGER = 15

const literals = <T extends string>(ids: ReadonlyArray<T>) =>
  v.union(...ids.map((id) => v.literal(id)))
export const shopValidator = literals(SHOP_IDS)
export const orderValidator = v.object({
  bread: literals(idsOf(BREADS)),
  filling: literals(idsOf(FILLINGS)),
  sauces: v.array(literals(idsOf(SAUCES))),
  onions: v.boolean(),
  extra: v.boolean(),
})
const donerValidator = v.object({
  order: orderValidator,
  shop: shopValidator,
  madeAt: v.number(),
})
const eaterValidator = v.object({
  /** In their hands, or in the bag. */
  doner: v.optional(donerValidator),
  ate: v.optional(v.object({ at: v.number(), garlic: v.boolean() })),
})

/** What a flat stores for döner. Every field must be optional. */
export const home = v.object({
  players: v.optional(v.record(v.id('users'), eaterValidator)),
  stamps: v.optional(v.number()),
  /** The last order, so that both see it being carved. */
  last: v.optional(v.object({ shop: shopValidator, at: v.number() })),
  /** What came of the last meal, for both to read. */
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})
/** What a player takes along to their next flat for döner. */
export const keeps = v.object({ ateAt: v.optional(v.number()) })

export type Order = Infer<typeof orderValidator>
export type Doner = Infer<typeof donerValidator>
export type Ate = NonNullable<Infer<typeof eaterValidator>['ate']>

/** "Mit allem", which is the right answer. */
export const WITH_EVERYTHING: Order = {
  bread: 'bread',
  filling: 'veal',
  sauces: ['herb', 'garlic', 'hot'],
  onions: true,
  extra: false,
}

export const priceOf = ({ bread, extra }: Order) =>
  BREADS[bread].price + (extra ? EXTRA_PRICE : 0)
export const isFree = (stamps: number | undefined) =>
  (stamps ?? 0) >= STAMPS_FOR_FREE_ONE
/** A free one empties the card and gets no stamp. */
export const stampsAfter = (stamps: number | undefined) =>
  isFree(stamps) ? 0 : (stamps ?? 0) + 1

export const isWarm = ({ madeAt }: Pick<Doner, 'madeAt'>, now: number) =>
  now - madeAt < WARM_MS
/** How long until they can eat another one. 0 when they can. */
export const msUntilHungry = (ate: Pick<Ate, 'at'> | undefined, now: number) =>
  ate ? Math.max(0, ate.at + TOO_FULL_FOR_MS - now) : 0
export const isTogether = (ate: Pick<Ate, 'at'> | undefined, now: number) =>
  ate !== undefined && now - ate.at < ATE_TOGETHER_WITHIN_MS

/** The same sauce twice is still one sauce. */
export const withoutDoubleSauces = (order: Order): Order => ({
  ...order,
  sauces: idsOf(SAUCES).filter((id) => order.sauces.includes(id)),
})

/** What they say across the counter to an order. */
export function remarkOnOrder({ sauces, onions, filling }: Order): string {
  if (sauces.length === 0) return 'No sauce? Dry. Brave.'
  if (sauces.length === 3 && onions) return 'With everything. Good.'
  if (sauces.includes('hot')) return 'Hot, or hot hot?'
  if (sauces.includes('garlic')) return 'Garlic. No meetings today?'
  if (!onions) return 'No onions. Somebody has plans.'
  if (filling === 'falafel') return 'Falafel. Made this morning.'
  return 'Coming right up.'
}

/** What a meal is remembered for. `other` is a partner who is right there. */
export function verdictOnMeal(
  { name, garlic }: { name: string; garlic: boolean },
  other: { name: string; garlic: boolean | null } | null,
): string {
  if (!other)
    return garlic
      ? `${name} had a döner and smells of garlic.`
      : `${name} had a döner and feels better.`
  if (other.garlic === null)
    return garlic
      ? `${name} smells of garlic. ${other.name} does not, yet.`
      : `${name} had a döner. ${other.name} watched every bite.`
  if (garlic && other.garlic)
    return 'You both smell of garlic, so nobody does. A good meal.'
  if (garlic || other.garlic)
    return `You ate together. ${garlic ? name : other.name} smells of garlic. It is forgiven.`
  return 'You ate together. Nobody said anything for four minutes.'
}
