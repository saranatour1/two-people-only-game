import { lazy } from 'react'
import { DRINKS, DRINK_IDS } from '../../../../convex/lib/drinks'
import { BeerIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { servedAs } from './items'
import { useDrinks } from './use-drinks'

const Served = lazy(() => import('./things'))

export const drinks: Feature = {
  use: useDrinks,
  items: Object.fromEntries(
    DRINK_IDS.map((id) => [
      servedAs(id),
      {
        name: DRINKS[id].name,
        Icon: BeerIcon,
        putBack: null,
        width: 0.07,
        Body: () => <Served id={id} />,
      },
    ]),
  ),
}
