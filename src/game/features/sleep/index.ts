import { lazy } from 'react'
import { BAGS } from '../../../../convex/lib/sleep'
import type { Feature } from '../feature'
import { BOTTLE_BAGS } from '../feature'
import { useSleep } from './use-sleep'

const [small, big, huge] = BOTTLE_BAGS

/** Going to bed while your partner gathers things for you. */
export const sleep: Feature = {
  use: useSleep,
  items: {
    [small]: {
      name: BAGS[0].name,
      width: 0.28,
      Body: lazy(async () => ({ default: (await import('./bag')).SmallBag })),
    },
    [big]: {
      name: BAGS[1].name,
      width: 0.38,
      Body: lazy(async () => ({ default: (await import('./bag')).BigBag })),
    },
    [huge]: {
      name: BAGS[2].name,
      width: 0.52,
      Body: lazy(async () => ({ default: (await import('./bag')).HugeBag })),
    },
  },
}
