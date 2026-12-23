import { SHIFTS } from './catalog.ts'
import type { ShiftId } from './catalog.ts'
import type { home as insurance } from './insurance.ts'
import type { home as tax } from './tax.ts'
import type { Infer } from 'convex/values'

/**
 * Switched off, but not deleted. The game is about the pet and the two of you,
 * and all of this led away from it. To switch something on again, take its name
 * out of these lists. Nothing that a flat has stored for it is ever removed.
 */

/** Features that show nothing and start nothing. See `park` in the browser. */
const PARKED = [
  'air',
  'forum',
  'insurance',
  'milestones',
  'museum',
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

/** What a flat has stored for the features that can owe it something. */
type Begun = {
  insurance?: Infer<typeof insurance>
  tax?: Infer<typeof tax>
}

/**
 * The parked features in which something may still be under way. The browser asks
 * the server about these and leaves the others alone. Rather one too many: the
 * feature itself knows the time, and has the last word with `pending`.
 */
export function begunIn({ insurance, tax }: Begun): Array<Parked> {
  const begun: Partial<Record<Parked, boolean>> = {
    insurance: Object.values(insurance?.players ?? {}).some(({ bill }) => bill),
    tax: tax?.sent !== undefined,
  }
  return PARKED.filter((name) => isParked(name) && begun[name])
}
