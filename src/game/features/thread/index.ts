import { lazy } from 'react'
import type { Feature } from '../feature'
import { ThreadIcon } from './icons'
import { HAND_FROM_FEET, THREAD } from './thread'
import { useThread } from './use-thread'

/** A ball of thread to drag through the flat, with the pet after its end. */
export const thread: Feature = {
  use: useThread,
  items: {
    [THREAD]: {
      name: 'Ball of thread',
      Icon: ThreadIcon,
      putBack: 'Put it back',
      width: 0.15,
      beside: HAND_FROM_FEET,
      Body: lazy(() => import('./ball')),
    },
  },
}
