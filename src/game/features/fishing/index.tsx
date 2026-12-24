import { lazy } from 'react'
import { CATCH_IDS, kindOf } from '../../../../convex/lib/fishing'
import { FishIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { SIZES, itemOf, longOf, widthOf } from './items'
import { useFishing } from './use-fishing'

const Body = lazy(() => import('./body'))

/** A rod each, three places on the Böhme, and a book of everything in it. */
export const fishing: Feature = {
  use: useFishing,
  items: Object.fromEntries(
    CATCH_IDS.flatMap((id) =>
      SIZES.map((size) => [
        itemOf(id, size),
        {
          name: kindOf(id).name,
          Icon: FishIcon,
          // The card with its name has the buttons for it.
          putBack: null,
          width: widthOf(id, size),
          Body: () => <Body id={id} long={longOf(id, size)} />,
        },
      ]),
    ),
  ),
}
