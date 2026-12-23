import { FOODS, TOYS } from '../../../../convex/lib/catalog'
import { STORE_LEVEL } from '../../world/levels'

/** In front of the glass doors, and out past the gate with the name on it. */
export const ENTRANCE = { x: -330.3, z: 226.6 }
export const OUTSIDE = { x: -331.5, z: 213.5, turn: Math.PI }

export const EXIT = { x: -7.6, z: 4 }
export const BASKETS = { x: -5.3, z: 5.6 }
export const TILL = { x: 1.1, z: 3.5 }

/** Pet food on one side of an aisle, toys on the other. Metres. */
export const FOOD_SHELF = { x: -0.6, z: 0.3, width: 7, step: 1.12 }
export const TOY_SHELF = { x: -0.6, z: -2.9, width: 7, step: 1.05 }

/** Where everything stands, from left to right in the order of the catalog. */
export const SHELVES = [
  ...FOODS.map(({ id }, index) => ({
    id,
    x: FOOD_SHELF.x + (index - (FOODS.length - 1) / 2) * FOOD_SHELF.step,
    z: FOOD_SHELF.z,
  })),
  ...TOYS.map(({ id }, index) => ({
    id,
    x: TOY_SHELF.x - TOY_SHELF.width / 2 + 0.65 + index * TOY_SHELF.step,
    z: TOY_SHELF.z,
  })),
]

/** The two sides of the sliding doors along the left wall. */
export const DOOR = { from: 3, to: 5, x: STORE_LEVEL.bounds.minX }
