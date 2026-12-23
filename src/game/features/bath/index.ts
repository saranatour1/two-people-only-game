import type { Feature } from '../feature'
import { useBath } from './use-bath'

/** Washing the pet, whether it likes that or not. */
export const bath: Feature = { use: useBath }
