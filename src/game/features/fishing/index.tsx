import { lazy } from 'react'
import { CATCH_IDS, kindOf } from '../../../../convex/lib/fishing'
import { FishIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { SIZES, itemOf, longOf, widthOf } from './items'
import { useFishing } from './use-fishing'

const Body = lazy(() => import('./body'))

export const fishing: Feature = {
  use: useFishing,
  items: Object.fromEntries(
    CATCH_IDS.flatMap((id) =>
      SIZES.map((size) => [
        itemOf(id, size),
        {
          name: kindOf(id).name,
          Icon: FishIcon,
          putBack: null,
          width: widthOf(id, size),
          Body: () => <Body id={id} long={longOf(id, size)} />,
        },
      ]),
    ),
  ),
}
