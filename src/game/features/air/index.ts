import type { Feature } from '../feature'
import { CHAIR_SEATS } from './places'
import { useAir } from './use-air'

/** Lüften: the window, the armchair in front of it, and the heating below it. */
export const air: Feature = { use: useAir, seats: CHAIR_SEATS }
