import { lazy } from 'react'
import type { Feature } from '../feature'
import { OWNERS } from '../../../../convex/lib/trouble'
import { ownerName } from './sheets'
import { BIKE, parcelFor, useTrouble } from './use-trouble'

const LabelledBox = lazy(async () => ({
  default: (await import('./scene')).LabelledBox,
}))

/** Lost wallets, stolen bikes, leaking pipes and complaining neighbours. */
export const trouble: Feature = {
  use: useTrouble,
  items: {
    [BIKE]: {
      width: 0.5,
      beside: { side: 0.3, y: 1.075, z: 0.26 },
      Body: lazy(() => import('./bike')),
    },
    ...Object.fromEntries(
      OWNERS.map((owner) => [
        parcelFor(owner),
        { width: 0.44, Body: () => <LabelledBox name={ownerName(owner)} /> },
      ]),
    ),
  },
}
