import { FOODS, TOYS } from '../../../../convex/lib/catalog'
import { STORE_LEVEL } from '../../world/levels'

export const ENTRANCE = { x: -330.3, z: 226.6 }
export const OUTSIDE = { x: -331.5, z: 213.5, turn: Math.PI }

export const EXIT = { x: -7.6, z: 4 }
export const BASKETS = { x: -5.3, z: 5.6 }
export const TILL = { x: 1.1, z: 3.5 }

export const FOOD_SHELF = { x: -0.6, z: 0.3, width: 7, step: 0.69 }
export const TOY_SHELF = { x: -0.6, z: -2.9, width: 7, step: 0.86 }
export const DRY_SHELF = { x: 6.4, z: 2.6, width: 3, step: 0.5 }

export const CRATE = { z: 0.88, x: 0.6 }
export const BINS = Array.from(
  { length: 6 },
  (_, column) => -4.15 + column * CRATE.z,
)
export const COOLER = { x: 0.5, z: -5.55 }
export const COOL = [
  { id: 'milk', x: -1.4 },
  { id: 'egg', x: -0.9 },
  { id: 'butter', x: -0.3 },
  { id: 'cheese', x: 0.2 },
  { id: 'ham', x: 0.76 },
  { id: 'sausage', x: 1.12 },
  { id: 'quark', x: 1.42 },
] as const
export const DRY = (
  ['noodles', 'flour', 'rice', 'lentils', 'kraut'] as const
).map((id, index) => ({
  id,
  x: DRY_SHELF.x - DRY_SHELF.width / 2 + 0.29 + index * DRY_SHELF.step,
}))
export const BAKERY = { x: -4.2, z: -5.6 }
export const GREENS = [
  { id: 'tomato', bin: 0 },
  { id: 'mushroom', bin: 1 },
  { id: 'apple', bin: 2 },
  { id: 'onion', bin: 3 },
  { id: 'carrot', bin: 4 },
  { id: 'potato', bin: 5 },
] as const

export const DRINKS = [
  { id: 'beer', x: 5.05 },
  { id: 'wine', x: 7.25 },
] as const

export const TREAT_STAND = { x: 3.22, z: 0.3 } as const

export const GROCERIES = [
  ...COOL.map(({ id, x }) => ({ id, x, z: COOLER.z + 0.75 })),
  ...DRY.map(({ id, x }) => ({ id, x, z: DRY_SHELF.z + 0.75 })),
  ...DRINKS.map(({ id, x }) => ({ id, x: Math.min(x, 7), z: -4.4 })),
  { id: 'bread', x: BAKERY.x, z: BAKERY.z + 0.75 },
  ...GREENS.map(({ id, bin }) => ({ id, x: -6.25, z: BINS[bin] })),
]

export const SHELVES = [
  ...FOODS.map(({ id }, index) => ({
    id,
    x: FOOD_SHELF.x + (index - (FOODS.length - 1) / 2) * FOOD_SHELF.step,
    z: FOOD_SHELF.z,
  })),
  ...TOYS.map(({ id }, index) => ({
    id,
    x: TOY_SHELF.x + (index - (TOYS.length - 1) / 2) * TOY_SHELF.step,
    z: TOY_SHELF.z,
  })),
]

export const DOOR = { from: 3, to: 5, x: STORE_LEVEL.bounds.minX }
