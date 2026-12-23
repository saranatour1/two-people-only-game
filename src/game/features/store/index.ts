import { lazy } from 'react'
import type { Feature } from '../feature'
import { BAG, BASKET, useStore } from './use-store'

/** The supermarket: shelves, a basket for two and a till. */
export const store: Feature = {
  use: useStore,
  items: {
    [BASKET]: {
      width: 0.46,
      Body: lazy(() =>
        import('./things').then(({ Basket }) => ({ default: Basket })),
      ),
    },
    [BAG]: {
      width: 0.34,
      Body: lazy(() =>
        import('./things').then(({ PaperBag }) => ({ default: PaperBag })),
      ),
    },
  },
}
