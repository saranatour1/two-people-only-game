import { lazy } from 'react'
import type { Feature } from '../feature'
import { CupIcon, PawIcon } from './icons'
import { BENCH_SEATS } from './places'
import { CARRIER, COFFEE, useWalkies } from './use-walkies'

const Carrier = lazy(() =>
  import('./things').then(({ Carrier }) => ({ default: Carrier })),
)
const Coffee = lazy(() =>
  import('./things').then(({ Coffee }) => ({ default: Coffee })),
)

/** Walking the pet through town, and strolling with your partner. */
export const walkies: Feature = {
  use: useWalkies,
  items: {
    [CARRIER]: {
      name: 'The cat, in its carrier',
      hint: 'It has seen what you are doing.',
      Icon: PawIcon,
      putBack: 'Let it out',
      width: 0.5,
      Body: Carrier,
    },
    [COFFEE]: {
      name: 'Coffee to go',
      hint: 'Goes well with a bench.',
      Icon: CupIcon,
      width: 0.08,
      Body: Coffee,
    },
  },
  seats: BENCH_SEATS,
}
