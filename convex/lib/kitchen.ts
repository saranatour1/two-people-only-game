import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { PORTIONS, mealValidator, panValidator } from './cooking.ts'

type Store = 'fridge' | 'cupboard' | 'pantry'

type Food = {
  name: string
  at: Store
  start: number
  price: number
  pack: number
  blurb: string
  caught?: true
}
export const FOOD = {
  egg: {
    name: 'Egg',
    at: 'fridge',
    start: 6,
    price: 2,
    pack: 6,
    blurb: 'Six in a box. Look for cracks first, like everybody does.',
  },
  milk: {
    name: 'Milk',
    at: 'fridge',
    start: 2,
    price: 1,
    pack: 1,
    blurb: 'From cows that live around the corner.',
  },
  butter: {
    name: 'Butter',
    at: 'fridge',
    start: 2,
    price: 2,
    pack: 1,
    blurb: 'Eggs and noodles are better with it.',
  },
  cheese: {
    name: 'Cheese',
    at: 'fridge',
    start: 3,
    price: 3,
    pack: 2,
    blurb: 'Two pieces, with holes.',
  },
  ham: {
    name: 'Ham',
    at: 'fridge',
    start: 2,
    price: 3,
    pack: 2,
    blurb: 'Sliced thin, for bread or for the pan.',
  },
  tomato: {
    name: 'Tomato',
    at: 'fridge',
    start: 4,
    price: 2,
    pack: 4,
    blurb: 'Four of them. The start of any sauce.',
  },
  bread: {
    name: 'Bread',
    at: 'cupboard',
    start: 2,
    price: 2,
    pack: 1,
    blurb: 'Still warm from the oven at the back.',
  },
  noodles: {
    name: 'Noodles',
    at: 'cupboard',
    start: 2,
    price: 1,
    pack: 1,
    blurb: 'Dinner for the days when nobody has an idea.',
  },
  flour: {
    name: 'Flour',
    at: 'cupboard',
    start: 2,
    price: 1,
    pack: 1,
    blurb: 'Type 405. You need it for Pfannkuchen.',
  },
  potato: {
    name: 'Potatoes',
    at: 'cupboard',
    start: 4,
    price: 2,
    pack: 4,
    blurb: 'Four of them. Boil them, fry them or mash them.',
  },
  onion: {
    name: 'Onion',
    at: 'cupboard',
    start: 3,
    price: 1,
    pack: 3,
    blurb: 'Three of them. Worth a few tears.',
  },
  fish: {
    name: 'Fish fillet',
    at: 'fridge',
    start: 0,
    price: 0,
    pack: 1,
    blurb: 'Out of the Böhme, and not from a freezer.',
    caught: true,
  },
  salmon: {
    name: 'Salmon fillet',
    at: 'fridge',
    start: 0,
    price: 0,
    pack: 1,
    blurb: 'It came all the way from the sea for this.',
    caught: true,
  },
  sausage: {
    name: 'Bratwurst',
    at: 'fridge',
    start: 0,
    price: 4,
    pack: 2,
    blurb: 'Two of them. Good with Sauerkraut, better with curry.',
  },
  quark: {
    name: 'Quark',
    at: 'fridge',
    start: 0,
    price: 1,
    pack: 1,
    blurb: 'Not yoghurt, and not cheese. Do not ask, just eat it.',
  },
  mushroom: {
    name: 'Mushrooms',
    at: 'pantry',
    start: 0,
    price: 2,
    pack: 3,
    blurb: 'Three of them, and they are the legal kind.',
  },
  carrot: {
    name: 'Carrots',
    at: 'pantry',
    start: 0,
    price: 1,
    pack: 3,
    blurb: 'Three of them. Good for your eyes, says every grandma.',
  },
  apple: {
    name: 'Apples',
    at: 'pantry',
    start: 0,
    price: 2,
    pack: 4,
    blurb: 'Four of them, from the Altes Land. One is always bruised.',
  },
  rice: {
    name: 'Rice',
    at: 'pantry',
    start: 0,
    price: 2,
    pack: 2,
    blurb: 'Enough for two pans. It sticks to both.',
  },
  lentils: {
    name: 'Lentils',
    at: 'pantry',
    start: 0,
    price: 2,
    pack: 2,
    blurb: 'Enough for two pans, and for not going out afterwards.',
  },
  kraut: {
    name: 'Sauerkraut',
    at: 'pantry',
    start: 0,
    price: 2,
    pack: 1,
    blurb: 'Cabbage that somebody forgot on purpose.',
  },
  beer: {
    name: 'Beer',
    at: 'fridge',
    start: 0,
    price: 5,
    pack: 6,
    blurb: 'Six bottles. Take one out of the fridge to drink it.',
  },
  wine: {
    name: 'Wine',
    at: 'fridge',
    start: 0,
    price: 4,
    pack: 1,
    blurb: 'Red, and stronger than beer. The label has a castle on it.',
  },
} as const satisfies Record<string, Food>
export type FoodId = keyof typeof FOOD
export const FOOD_IDS = Object.keys(FOOD) as Array<FoodId>

export const DISHES = {
  plates: { name: 'Plates' },
  cutlery: { name: 'Cutlery' },
  glasses: { name: 'Glasses' },
  candle: { name: 'Candle' },
} as const
export type DishId = keyof typeof DISHES
export const DISH_IDS = Object.keys(DISHES) as Array<DishId>
const DISHES_FOR_SET_TABLE: ReadonlyArray<DishId> = [
  'plates',
  'cutlery',
  'glasses',
]

export const PET_FOOD: Readonly<Record<string, Store>> = {
  kibble: 'cupboard',
  tuna: 'cupboard',
  stew: 'cupboard',
  pate: 'cupboard',
  vet: 'cupboard',
  raw: 'fridge',
  sardines: 'pantry',
  mousse: 'pantry',
  crickets: 'pantry',
  caviar: 'pantry',
  cream: 'cupboard',
  cheeseCream: 'pantry',
}

export type ThingId = FoodId | DishId
export const isFood = (id: string): id is FoodId => Object.hasOwn(FOOD, id)
export const isOnlyFromRiver = (id: string) =>
  isFood(id) && (FOOD[id] as Food).caught === true
export const isDish = (id: string): id is DishId => Object.hasOwn(DISHES, id)
export const isThing = (id: string): id is ThingId => isFood(id) || isDish(id)
export const thingName = (id: ThingId) =>
  isFood(id) ? FOOD[id].name : DISHES[id].name

export const home = v.object({
  stock: v.optional(v.record(v.string(), v.number())),
  bag: v.optional(v.record(v.string(), v.number())),
  away: v.optional(v.record(v.string(), v.number())),
  table: v.optional(v.array(v.string())),
  pan: v.optional(panValidator),
  meal: v.optional(mealValidator),
  learned: v.optional(v.array(v.string())),
  dirty: v.optional(v.boolean()),
  greasy: v.optional(v.boolean()),
  bowl: v.optional(
    v.object({
      clean: v.optional(v.boolean()),
      fullAt: v.optional(v.number()),
    }),
  ),
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})
export type Kitchen = Infer<typeof home>

export const DIRTY_PAN_TEXT =
  'The pan is dirty. Do the dishes at the sink first.'

export const needsWashing = ({ dirty, greasy }: Kitchen = {}) =>
  Boolean(dirty || greasy)

export const stockOf = ({ stock }: Kitchen, id: FoodId) =>
  stock?.[id] ?? FOOD[id].start

export const MAX_FOOD_ON_TABLE = 6
const looseOn = (table: ReadonlyArray<string>) => table.filter(isFood).length

export const withStock = (
  kitchen: Kitchen,
  id: FoodId,
  by: number,
): Kitchen => ({
  ...kitchen,
  stock: { ...kitchen.stock, [id]: stockOf(kitchen, id) + by },
})

export function bought(kitchen: Kitchen, ids: ReadonlyArray<FoodId>): Kitchen {
  const bag = { ...kitchen.bag }
  for (const id of ids) bag[id] = (bag[id] ?? 0) + FOOD[id].pack
  return { ...kitchen, bag }
}

export function unpacked({ bag = {}, ...kitchen }: Kitchen): Kitchen {
  return FOOD_IDS.reduce(
    (after, id) => (bag[id] ? withStock(after, id, bag[id]) : after),
    kitchen as Kitchen,
  )
}

export function putOnTable(kitchen: Kitchen, id: ThingId): Kitchen | string {
  const table = kitchen.table ?? []
  if (table.includes(id)) return 'There is one on the table already.'
  const next = { ...kitchen, table: [...table, id] }
  if (!isFood(id)) return next
  if (looseOn(table) >= MAX_FOOD_ON_TABLE) return 'The table is full.'
  if (stockOf(kitchen, id) < 1) return 'That is all gone.'
  return withStock(next, id, -1)
}

export const leftValidator = v.object({
  left: v.array(v.string()),
  why: v.union(v.null(), v.string()),
})

export function putArmfulOnTable(
  kitchen: Kitchen,
  ids: ReadonlyArray<ThingId>,
) {
  let after = kitchen
  let why: string | null = null
  const left: Array<ThingId> = []
  for (const id of ids) {
    const next = putOnTable(after, id)
    if (typeof next === 'string') {
      why ??= next
      left.push(id)
    } else after = next
  }
  return { kitchen: after, left, why }
}

export function takeOffTable(kitchen: Kitchen, id: ThingId): Kitchen | null {
  const table = kitchen.table ?? []
  if (!table.includes(id)) return null
  const next = { ...kitchen, table: table.filter((one) => one !== id) }
  return isFood(id) ? withStock(next, id, 1) : next
}

export function eatenFrom(kitchen: Kitchen, place: number): Kitchen {
  const { meal, table = [], dirty = false } = kitchen
  if (!meal) return kitchen
  const eaten = [...(meal.eaten ?? []), place]
  const isLast = eaten.length >= PORTIONS
  return {
    ...kitchen,
    dirty: dirty || table.includes('plates'),
    meal: isLast ? undefined : { ...meal, eaten },
    greasy: isLast,
  }
}

export const isSet = (table: ReadonlyArray<string> = []) =>
  DISHES_FOR_SET_TABLE.every((id) => table.includes(id))

type Counts = Readonly<Record<string, number>>
const plus = (counts: Counts, id: string, by: number) => ({
  ...counts,
  [id]: Math.max(0, (counts[id] ?? 0) + by),
})

export const petFoodMoved = (
  { inventory, away = {} }: { inventory: Counts; away?: Counts },
  id: string,
  count: number,
) => ({
  inventory: plus(inventory, id, -count),
  away: plus(away, id, count),
})
