import type { Feature } from '../feature'
import { useVisits } from './use-visits'

/** Neighbours who ring, come in, look around and meet the pet. */
export const visits: Feature = { use: useVisits }
