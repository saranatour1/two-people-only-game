import type { Feature } from '../feature'
import { SEATS } from './places'
import { useOffices } from './use-offices'

export const offices: Feature = { use: useOffices, seats: SEATS }
