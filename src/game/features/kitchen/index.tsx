import { lazy } from 'react'
import {
  DISH_IDS,
  FOOD_IDS,
  isFood,
  thingName,
} from '../../../../convex/lib/kitchen'
import { isBottled } from '../../../../convex/lib/drinks'
import { BeerIcon, FoodIcon } from '../../ui/icons'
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
        {
          name: thingName(id),
          hint: isBottled(id)
            ? 'Drink it here, on the sofa or at the table.'
            : isFood(id)
              ? 'Put it in the pan or on the table, then get the next thing.'
              : 'Put it on the table, or back in the cupboard.',
          Icon: isBottled(id) ? BeerIcon : FoodIcon,
          putBack: 'Put it back',
          width: WIDTHS[id],
          // These look like whatever has become of them.
          Body: id === 'plates' ? HeldPlates : () => <Thing id={id} />,
        },
      ]),
    ),
    [MEAL]: {
      name: 'Pan',
      hint: 'Put it on the table, then sit down and eat.',
      Icon: FoodIcon,
      putBack: 'Put it back',
      width: 0.21,
      Body: HeldMeal,
    },
  },
  seats: DINING_SEATS,
}
