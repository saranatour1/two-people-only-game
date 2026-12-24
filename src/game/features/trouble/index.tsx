import { lazy } from 'react'
import type { Feature } from '../feature'
import { WALLET_AND_PARCEL_OWNERS } from '../../../../convex/lib/trouble'
import { BoxIcon } from '../../ui/icons'
import { BikeIcon } from './icons'
import { ownerName } from './owner'
import { BIKE, parcelFor, useTrouble } from './use-trouble'

const LabelledBox = lazy(async () => ({
  default: (await import('./scene')).LabelledBox,
}))

/** Lost wallets, stolen bikes, leaking pipes and complaining neighbours. */
export const trouble: Feature = {
  use: useTrouble,
  items: {
    [BIKE]: {
      name: 'Your bike',
      hint: 'Lock it at the rack by your front door.',
      Icon: BikeIcon,
      putBack: 'Let go',
      width: 0.5,
      beside: { side: 0.3, y: 1.075, z: 0.26 },
      Body: lazy(() => import('./bike')),
    },
    ...Object.fromEntries(
      WALLET_AND_PARCEL_OWNERS.map((owner) => [
        parcelFor(owner),
        {
          name: `Parcel for ${ownerName(owner)}`,
          hint: 'Take it to them. They are on your map.',
          Icon: BoxIcon,
          putBack: 'Put it back',
          width: 0.44,
          Body: () => <LabelledBox name={ownerName(owner)} />,
        },
      ]),
    ),
  },
}
