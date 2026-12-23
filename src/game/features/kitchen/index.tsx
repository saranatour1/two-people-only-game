import { lazy } from 'react'
import {
  DISH_IDS,
  FOOD,
  FOOD_IDS,
  isFood,
  thingName,
} from '../../../../convex/lib/kitchen'
import { FoodIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { WIDTHS, itemOf } from './items'
import { DINING_SEATS } from './places'
import { useKitchen } from './use-kitchen'

const Thing = lazy(() => import('./things'))

/** A fridge and a cupboard that open, and a table to put things on. */
export const kitchen: Feature = {
  use: useKitchen,
  items: Object.fromEntries(
    [...FOOD_IDS, ...DISH_IDS].map((id) => [
      itemOf(id),
      {
        name: thingName(id),
        hint: `Put it on the table, or back in the ${isFood(id) ? FOOD[id].at : 'cupboard'}.`,
        Icon: FoodIcon,
        putBack: 'Put it back',
        width: WIDTHS[id],
        Body: () => <Thing id={id} />,
      },
    ]),
  ),
  seats: DINING_SEATS,
}
