import { lazy } from 'react'
import type { Feature } from '../feature'
import { BOTTLES as BAG } from '../feature'
import { useSleep } from './use-sleep'

/** Going to bed while your partner gathers things for you. */
export const sleep: Feature = {
  use: useSleep,
  items: {
    [BAG]: {
      name: 'Bag of bottles',
      width: 0.44,
      Body: lazy(() => import('./bag')),
    },
  },
}
