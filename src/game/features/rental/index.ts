import type { Feature } from '../feature'
import { useRental } from './use-rental'

/** E-bikes and e-scooters that stand about in town, for rent by the minute. */
export const rental: Feature = { use: useRental }
