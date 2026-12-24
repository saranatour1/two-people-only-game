import { lazy } from 'react'
import {
  DISH_IDS,
  FOOD_IDS,
  isFood,
  thingName,
} from '../../../../convex/lib/kitchen'
import { isBottled } from '../../../../convex/lib/drinks'
import { BeerIcon, FoodIcon } from '../../ui/icons'
import type { Carried, Feature } from '../feature'
import { onTray } from './armful'
import { MEAL, WIDTHS, itemOf, thingsIn } from './items'
import { DINING_SEATS } from './places'
import { useKitchen } from './use-kitchen'

const Thing = lazy(() => import('./things'))
const HeldMeal = lazy(() =>
  import('./cooked').then((made) => ({ default: made.HeldMeal })),
)
const HeldPlates = lazy(() =>
  import('./cooked').then((made) => ({ default: made.HeldPlates })),
)

const Armful = lazy(() =>
  import('./cooked').then((made) => ({ default: made.HeldArmful })),
)

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })
const armfuls = new Map<string, Carried>()
/** Several things at once, which everybody carries on a tray. */
function armful(itemId: string): Carried | null {
  const things = thingsIn(itemId)
  if (things.length < 2) return null
  let item = armfuls.get(itemId)
  if (!item) {
    const kinds = [...new Set(things)].map((id, index) => {
      const count = things.filter((one) => one === id).length
      const name = index > 0 ? thingName(id).toLowerCase() : thingName(id)
      return count > 1 ? `${name} × ${count}` : name
    })
    item = {
      name: listFormat.format(kinds),
      hint: things.some((id) => isFood(id) && !isBottled(id))
        ? 'Put it all in the pan or on the table.'
        : 'Put it all on the table.',
      Icon: FoodIcon,
      putBack: 'Put it all back',
      width: onTray(things).wide,
      Body: () => <Armful things={things} />,
    }
    armfuls.set(itemId, item)
  }
  return item
}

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
              ? 'Put it in the pan or on the table.'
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
  madeItem: armful,
  seats: DINING_SEATS,
}
