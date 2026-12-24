import type { Feature } from '../feature'
import { SEATS } from './places'
import { useTiergarten } from './use-tiergarten'

export const tiergarten: Feature = { use: useTiergarten, seats: SEATS }
