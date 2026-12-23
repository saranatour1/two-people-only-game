import { lazy } from 'react'
import type { Feature } from '../feature'
import { BIKE, PARCEL, useTrouble } from './use-trouble'

/** Lost wallets, stolen bikes, leaking pipes and complaining neighbours. */
export const trouble: Feature = {
  use: useTrouble,
  items: {
    [BIKE]: { width: 0.5, Body: lazy(() => import('./bike')) },
    [PARCEL]: {
      width: 0.44,
      Body: lazy(async () => ({
        default: (await import('./scene')).LabelledBox,
      })),
    },
  },
}
