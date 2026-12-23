import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { mealValidator, panValidator } from './cooking.ts'

/** What is in the fridge and the cupboard, and what is on the table. */

type Store = 'fridge' | 'cupboard'

/** What people eat. `start` is what a flat has when nobody bought anything. */
export const FOOD = {
  egg: { name: 'Egg', at: 'fridge', start: 6 },
  milk: { name: 'Milk', at: 'fridge', start: 2 },
  butter: { name: 'Butter', at: 'fridge', start: 2 },
  cheese: { name: 'Cheese', at: 'fridge', start: 3 },
  ham: { name: 'Ham', at: 'fridge', start: 2 },
  tomato: { name: 'Tomato', at: 'fridge', start: 4 },
  bread: { name: 'Bread', at: 'cupboard', start: 2 },
  noodles: { name: 'Noodles', at: 'cupboard', start: 2 },
  flour: { name: 'Flour', at: 'cupboard', start: 2 },
  potato: { name: 'Potatoes', at: 'cupboard', start: 4 },
  onion: { name: 'Onion', at: 'cupboard', start: 3 },
} as const satisfies Record<string, { name: string; at: Store; start: number }>
export type FoodId = keyof typeof FOOD
export const FOOD_IDS = Object.keys(FOOD) as Array<FoodId>

/** Always for two, and there is only one of each. They live in the cupboard. */
export const DISHES = {
  plates: { name: 'Plates' },
  cutlery: { name: 'Cutlery' },
  glasses: { name: 'Glasses' },
  candle: { name: 'Candle' },
} as const
export type DishId = keyof typeof DISHES
export const DISH_IDS = Object.keys(DISHES) as Array<DishId>
/** A candle is nice to have. The rest is what makes it a set table. */
const NEEDED: ReadonlyArray<DishId> = ['plates', 'cutlery', 'glasses']

/** Where pet food from the shop goes. Toys stay in their box by the door. */
export const PET_FOOD: Readonly<Record<string, Store>> = {
  kibble: 'cupboard',
  tuna: 'fridge',
  stew: 'fridge',
  pate: 'fridge',
  raw: 'fridge',
  vet: 'fridge',
}

export type ThingId = FoodId | DishId
export const isFood = (id: string): id is FoodId => Object.hasOwn(FOOD, id)
export const isDish = (id: string): id is DishId => Object.hasOwn(DISHES, id)
export const isThing = (id: string): id is ThingId => isFood(id) || isDish(id)
export const thingName = (id: ThingId) =>
  isFood(id) ? FOOD[id].name : DISHES[id].name

export const home = v.object({
  /**
   * How much food there is, without what is on the table. Whatever somebody
   * holds still counts, so nothing is lost with a connection.
   */
  stock: v.optional(v.record(v.string(), v.number())),
  /** Pet food that was put away. The rest waits by the door. */
  away: v.optional(v.record(v.string(), v.number())),
  /** What is on the table, in the order it got there. */
  table: v.optional(v.array(v.string())),
  /** What is in the pan while it is still being cooked. See lib/cooking.ts. */
  pan: v.optional(panValidator),
  /** What came out of it, in the same pan. */
  meal: v.optional(mealValidator),
  /** Somebody has eaten off the plates. */
  dirty: v.optional(v.boolean()),
  /** What came of the last dinner for two, for both to read. */
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})
export type Kitchen = Infer<typeof home>

export const stockOf = ({ stock }: Kitchen, id: FoodId) =>
  stock?.[id] ?? FOOD[id].start

/** Food besides the dishes. More does not fit between the plates. */
export const MAX_LOOSE = 6
const looseOn = (table: ReadonlyArray<string>) => table.filter(isFood).length

export const withStock = (
  kitchen: Kitchen,
  id: FoodId,
  by: number,
): Kitchen => ({
  ...kitchen,
  stock: { ...kitchen.stock, [id]: stockOf(kitchen, id) + by },
})

/** Puts something on the table, or says why not. */
export function put(kitchen: Kitchen, id: ThingId): Kitchen | string {
  const table = kitchen.table ?? []
  if (table.includes(id)) return 'There is one on the table already.'
  const next = { ...kitchen, table: [...table, id] }
  if (!isFood(id)) return next
  if (looseOn(table) >= MAX_LOOSE) return 'The table is full.'
  if (stockOf(kitchen, id) < 1) return 'That is all gone.'
  return withStock(next, id, -1)
}

/** Takes something off the table again. Null when somebody else was faster. */
export function clear(kitchen: Kitchen, id: ThingId): Kitchen | null {
  const table = kitchen.table ?? []
  if (!table.includes(id)) return null
  const next = { ...kitchen, table: table.filter((one) => one !== id) }
  return isFood(id) ? withStock(next, id, 1) : next
}

export const isSet = (table: ReadonlyArray<string> = []) =>
  NEEDED.every((id) => table.includes(id))

type Counts = Readonly<Record<string, number>>
const plus = (counts: Counts, id: string, by: number) => ({
  ...counts,
  [id]: Math.max(0, (counts[id] ?? 0) + by),
})

/** Moves pet food between the door and the kitchen. */
export const moved = (
  { inventory, away = {} }: { inventory: Counts; away?: Counts },
  id: string,
  count: number,
) => ({
  inventory: plus(inventory, id, -count),
  away: plus(away, id, count),
})
