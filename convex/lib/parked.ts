import { SHIFTS } from './catalog.ts'
import type { ShiftId } from './catalog.ts'

/**
 * Switched off, but not deleted. The game is about the pet and the two of you,
 * and all of this led away from it. To switch something on again, take its name
 * out of these lists. Nothing that a flat has stored for it is ever removed.
 */

/** Features that show nothing and start nothing. See `park` in the browser. */
const PARKED = [
  'air',
  'benefits',
  'forum',
  'insurance',
  'milestones',
  'museum',
  'offices',
  'tax',
] as const
export type Parked = (typeof PARKED)[number]

export const isParked = (feature: string): feature is Parked =>
  PARKED.some((name) => name === feature)

/** Jobs that keep one of you away for most of an evening. */
const PARKED_SHIFTS: ReadonlyArray<ShiftId> = [
  'spit',
  'shelves',
  'guard',
  'night',
]

/** What you can start. Who is on another shift finishes it, and is paid. */
export const OPEN_SHIFTS = SHIFTS.filter(
  ({ id }) => !PARKED_SHIFTS.includes(id),
)
