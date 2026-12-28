import type { Feature } from '../feature'
import { SEATS } from './seats'
import { useHeidepark } from './use-heidepark'

export const heidepark: Feature = { use: useHeidepark, seats: SEATS }
