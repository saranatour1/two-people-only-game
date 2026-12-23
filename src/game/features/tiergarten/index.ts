import type { Feature } from '../feature'
import { SEATS } from './places'
import { useTiergarten } from './use-tiergarten'

/** A small zoo in the grove, with benches to sit on until you are relaxed. */
export const tiergarten: Feature = { use: useTiergarten, seats: SEATS }
