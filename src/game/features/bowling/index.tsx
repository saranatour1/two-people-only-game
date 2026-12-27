import { PinsIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { BallBody } from './ball'
import { BALL_ITEM } from './items'
import { SEATS } from './places'
import { useBowling } from './use-bowling'

export const bowling: Feature = {
  use: useBowling,
  seats: SEATS,
  items: {
    [BALL_ITEM]: {
      name: 'Bowling ball',
      Icon: PinsIcon,
      putBack: 'Put it back',
      width: 0.2,
      Body: BallBody,
    },
  },
}
