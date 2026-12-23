import { lazy } from 'react'
import { DISH_IDS, FOOD_IDS } from '../../../../convex/lib/kitchen'
import type { Feature } from '../feature'
import { MEAL, WIDTHS, itemOf } from './items'
import { DINING_SEATS } from './places'
import { useKitchen } from './use-kitchen'

const Thing = lazy(() => import('./things'))
const HeldMeal = lazy(() =>
  import('./cooked').then((made) => ({ default: made.HeldMeal })),
)
const HeldPlates = lazy(() =>
  import('./cooked').then((made) => ({ default: made.HeldPlates })),
)

/** A fridge, a cupboard, a stove, and a table to put it all on. */
export const kitchen: Feature = {
  use: useKitchen,
  items: {
    ...Object.fromEntries(
      [...FOOD_IDS, ...DISH_IDS].map((id) => [
        itemOf(id),
        { width: WIDTHS[id], Body: () => <Thing id={id} /> },
      ]),
    ),
    // These look like whatever has become of them.
    [itemOf('plates')]: { width: WIDTHS.plates, Body: HeldPlates },
    [MEAL]: { width: 0.21, Body: HeldMeal },
  },
  seats: DINING_SEATS,
}
