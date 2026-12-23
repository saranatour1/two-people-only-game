import type { Feature } from '../feature'
import { useDriving } from './use-driving'

/** Grandma's old convertible: one of you drives, the other comes along. */
export const driving: Feature = { use: useDriving }
