import { lazy } from 'react'
import { BowlIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { BOWL } from './use-bowl'
import { useDeath } from './use-death'

const HeldBowl = lazy(() =>
  import('./salad').then((made) => ({ default: made.HeldBowl })),
)

/** Dying together, seeing how it happened and coming back later. */
export const death: Feature = {
  use: useDeath,
  items: {
    [BOWL]: {
      name: 'Grandma’s bowl',
      hint: 'Bring it back to her. She lives across the landing.',
      Icon: BowlIcon,
      putBack: 'Put it back',
      width: 0.24,
      Body: HeldBowl,
    },
  },
}
