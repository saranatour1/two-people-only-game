import type { Feature } from '../feature'
import { SEATS } from './places'
import { useMuseum } from './use-museum'

/** The Spielmuseum in Poststraße: three floors of toys, and stairs between them. */
export const museum: Feature = { use: useMuseum, seats: SEATS }
