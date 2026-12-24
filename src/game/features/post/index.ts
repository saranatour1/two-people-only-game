import type { Feature } from '../feature'
import { usePost } from './use-post'

/** The post office, where parcels go that the courier did not deliver. */
export const post: Feature = { use: usePost }
