import type { Feature } from '../feature'
import { SEATS } from './places'
import { useOffices } from './use-offices'

/** The Ausländerbehörde and the Agentur für Arbeit. */
export const offices: Feature = { use: useOffices, seats: SEATS }
