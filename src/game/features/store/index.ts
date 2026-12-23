import { lazy } from 'react'
import type { Feature } from '../feature'
import { ShopIcon } from '../../ui/icons'
import { BasketIcon } from './icons'
import { BAG, BASKET, useStore } from './use-store'

/** The supermarket: shelves, a basket for two and a till. */
export const store: Feature = {
  use: useStore,
  items: {
    [BASKET]: {
      name: 'Shopping basket',
      hint: 'Fill it from the shelves, then go to the till.',
      Icon: BasketIcon,
      putBack: 'Put it back',
      width: 0.46,
      Body: lazy(() =>
        import('./things').then(({ Basket }) => ({ default: Basket })),
      ),
    },
    [BAG]: {
      name: 'Your shopping',
      hint: 'Put it in the fridge or the cupboard.',
      Icon: ShopIcon,
      putBack: 'Put it down',
      width: 0.34,
      Body: lazy(() =>
        import('./things').then(({ PaperBag }) => ({ default: PaperBag })),
      ),
    },
  },
}
