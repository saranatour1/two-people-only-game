import { lazy } from 'react'
import type { Feature } from '../feature'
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
    [CARRIER]: { width: 0.5, Body: Carrier },
    [COFFEE]: { width: 0.08, Body: Coffee },
  },
  seats: BENCH_SEATS,
}
