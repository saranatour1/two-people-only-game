import type { Feature } from '../feature'
import { CHAIR_SEATS } from './places'
import { useAir } from './use-air'

export const air: Feature = { use: useAir, seats: CHAIR_SEATS }
