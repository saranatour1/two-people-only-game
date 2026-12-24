import { lazy } from 'react'
import { BREADS, idsOf } from '../../../../convex/lib/doner'
import { FoodIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { BITES, itemOf } from './items'
import { useDoner } from './use-doner'

const Body = lazy(async () => {
  const { DonerBody } = await import('./things')
  return { default: DonerBody }
})

export const doner: Feature = {
  use: useDoner,
  items: Object.fromEntries(
    idsOf(BREADS).flatMap((bread) =>
      BITES.map((bites) => [
        itemOf(bread, bites),
        {
          name: 'Döner',
          hint: 'Eat it at a table, or on the sofa at home.',
          Icon: FoodIcon,
          putBack: null,
          width: 0.17,
          Body: () => <Body bread={bread} bites={bites} />,
        },
      ]),
    ),
  ),
}
