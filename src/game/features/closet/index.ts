import type { Feature } from '../feature'
import { useCloset } from './use-closet'

/** The closet in the flat: open it, and wear what hangs in it. */
export const closet: Feature = { use: useCloset }
