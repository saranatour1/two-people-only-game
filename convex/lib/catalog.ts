import { GAME_HOUR, GAME_MINUTE } from './clock.ts'

export type Food = {
  id: string
  kind: 'food'
  name: string
  blurb: string
  price: number
}
export type Toy = {
  id: string
  kind: 'toy'
  name: string
  blurb: string
  price: number
}
export type Treat = {
  id: string
  kind: 'treat'
  name: string
  blurb: string
  price: number
}
export type Item = Food | Treat | Toy

export const FOODS: ReadonlyArray<Food> = [
  {
    id: 'kibble',
    kind: 'food',
    name: 'Corner shop kibble',
    blurb: 'Brown. Crunchy. Probably fine.',
    price: 4,
  },
  {
    id: 'tuna',
    kind: 'food',
    name: 'Tinned tuna',
    blurb: 'A classic, they say.',
    price: 7,
  },
  {
    id: 'sardines',
    kind: 'food',
    name: 'Sardines in oil',
    blurb: 'Six of them, and all six look at you.',
    price: 9,
  },
  {
    id: 'stew',
    kind: 'food',
    name: 'Chicken stew pouch',
    blurb: 'Now with visible chicken.',
    price: 12,
  },
  {
    id: 'mousse',
    kind: 'food',
    name: 'Pumpkin and turkey mousse',
    blurb: 'For sensitive stomachs. Yours will be, after opening it.',
    price: 15,
  },
  {
    id: 'pate',
    kind: 'food',
    name: 'Salmon pâté',
    blurb: '4.9 stars. The reviewers do not own cats.',
    price: 18,
  },
  {
    id: 'crickets',
    kind: 'food',
    name: 'Cricket crunch',
    blurb: 'The protein of the future. Some of it chirps.',
    price: 22,
  },
  {
    id: 'raw',
    kind: 'food',
    name: 'Organic raw bowl',
    blurb: 'Hand-massaged and single-origin.',
    price: 29,
  },
  {
    id: 'vet',
    kind: 'food',
    name: "Dr. Whisker's formula",
    blurb: 'No cat has refused it, says Dr. Whisker.',
    price: 42,
  },
  {
    id: 'caviar',
    kind: 'food',
    name: 'Royal caviar',
    blurb: 'As much as fits on a thumbnail. The spoon costs extra.',
    price: 55,
  },
]

export const TREATS: ReadonlyArray<Treat> = [
  {
    id: 'cream',
    kind: 'treat',
    name: 'Schlabbini cream tube',
    blurb: 'Salmon, more or less. You hold it, they lick it.',
    price: 5,
  },
  {
    id: 'cheeseCream',
    kind: 'treat',
    name: 'Schlabbini cheese tube',
    blurb: 'Tastes of cheese, and mostly of the holes.',
    price: 6,
  },
]

export const TOYS: ReadonlyArray<Toy> = [
  {
    id: 'ball',
    kind: 'toy',
    name: 'Crinkle ball',
    blurb: 'Rolls under the sofa within four seconds.',
    price: 9,
  },
  {
    id: 'wand',
    kind: 'toy',
    name: 'Feather wand',
    blurb: 'The feathers were ethically startled.',
    price: 14,
  },
  {
    id: 'tunnel',
    kind: 'toy',
    name: 'Crinkle tunnel',
    blurb: 'Two ways in. Neither will be used.',
    price: 26,
  },
  {
    id: 'mouse',
    kind: 'toy',
    name: 'Robot mouse',
    blurb: 'Has an app. Needs an account.',
    price: 38,
  },
  {
    id: 'flopper',
    kind: 'toy',
    name: 'Flopping fish',
    blurb: 'Flops by itself. Also at three in the morning.',
    price: 49,
  },
  {
    id: 'piano',
    kind: 'toy',
    name: 'Paw piano',
    blurb: 'Eight keys, and no way to turn it down.',
    price: 72,
  },
  {
    id: 'tree',
    kind: 'toy',
    name: 'Five-storey cat tree',
    blurb: 'Taller than your flat allows.',
    price: 95,
  },
  {
    id: 'castle',
    kind: 'toy',
    name: 'Velvet cat castle',
    blurb: 'Ships in a very nice box.',
    price: 160,
  },
]

export const ITEMS: ReadonlyArray<Item> = [...FOODS, ...TREATS, ...TOYS]

export function findItem(id: string): Item | undefined {
  return ITEMS.find((item) => item.id === id)
}

export const itemName = (item: Item, species: string) =>
  item.name.replace(/\bcat\b/, species)

export const SHIFTS = [
  {
    id: 'flyers',
    name: 'Hand out flyers',
    durationMs: 12 * GAME_MINUTE,
    pay: 10,
  },
  {
    id: 'cafe',
    name: 'Café shift',
    durationMs: 30 * GAME_MINUTE,
    pay: 55,
  },
  {
    id: 'luggage',
    name: 'Carry suitcases',
    durationMs: GAME_HOUR,
    pay: 100,
  },
  {
    id: 'spit',
    name: 'Shave the spit',
    durationMs: 1.5 * GAME_HOUR,
    pay: 140,
  },
  {
    id: 'shelves',
    name: 'Stack shelves',
    durationMs: 2 * GAME_HOUR,
    pay: 170,
  },
  {
    id: 'guard',
    name: 'Museum guard',
    durationMs: 4 * GAME_HOUR,
    pay: 280,
  },
  {
    id: 'night',
    name: 'Night watch',
    durationMs: 8 * GAME_HOUR,
    pay: 420,
  },
] as const

export type ShiftId = (typeof SHIFTS)[number]['id']

export const DELIVERY_MS = 20_000
export const STARTING_WALLET = 60
export const MAX_PLAYERS = 2
export const FLATS_PER_BUILDING = 4
export const MAX_BOXES = 3
export const MAX_PENDING_DELIVERIES = 6

export function addToSupplies(
  inventory: Readonly<Record<string, number>>,
  itemIds: ReadonlyArray<string>,
): Record<string, number> {
  const all = { ...inventory }
  for (const id of itemIds) all[id] = (all[id] ?? 0) + 1
  return all
}

export const leftToPickUp = (
  inventory: Readonly<Record<string, number>>,
  itemId: string,
  held: ReadonlyArray<string | null>,
) => (inventory[itemId] ?? 0) - held.filter((one) => one === itemId).length

export function boxesOf<T extends { id: string }>(
  deliveries: ReadonlyArray<T>,
): Array<Array<T>> {
  const boxes = new Map<string, Array<T>>()
  for (const one of deliveries)
    boxes.set(one.id, [...(boxes.get(one.id) ?? []), one])
  return [...boxes.values()]
}

export const STARTING_NEEDS = { food: 45, fun: 50 } as const
export const NEED_ALARM_LEVEL = 30
export const MEALS = { loved: 50, ate: 25 } as const
export const FULL_LEVEL = 90

export const NEED_LOSS_PER_HOUR = { food: 5, fun: 16 } as const
export type NeedName = keyof typeof NEED_LOSS_PER_HOUR

export type Need = { level: number; at: number }

export function needLevel(name: NeedName, need: Need, now: number): number {
  const hours = Math.max(0, now - need.at) / GAME_HOUR
  return Math.max(0, need.level - hours * NEED_LOSS_PER_HOUR[name])
}

export function msUntilAlarm(name: NeedName, need: Need): number | null {
  if (need.level <= NEED_ALARM_LEVEL) return null
  return (
    ((need.level - NEED_ALARM_LEVEL) / NEED_LOSS_PER_HOUR[name]) * GAME_HOUR
  )
}
