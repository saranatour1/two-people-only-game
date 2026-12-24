import type { Feature } from '../feature'
import { SEATS } from './places'
import { useMuseum } from './use-museum'

export const museum: Feature = { use: useMuseum, seats: SEATS }
