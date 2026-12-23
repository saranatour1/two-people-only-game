import type { Feature } from '../feature'
import { useSettle } from './use-settle'

/** Two people, one job, and a way to settle who has to do it. */
export const settle: Feature = { use: useSettle }
