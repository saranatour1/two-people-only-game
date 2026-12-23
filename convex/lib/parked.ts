import { SHIFTS } from './catalog.ts'
import type { ShiftId } from './catalog.ts'
import type { home as benefits } from './benefits.ts'
import type { home as insurance } from './insurance.ts'
import type { home as offices } from './offices.ts'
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

/** What a flat has stored for the features that can owe it something. */
type Begun = {
  residents?: ReadonlyArray<string>
  benefits?: Infer<typeof benefits>
  insurance?: Infer<typeof insurance>
  offices?: Infer<typeof offices>
  tax?: Infer<typeof tax>
}

/**
 * The parked features in which something may still be under way. The browser asks
 * the server about these and leaves the others alone. Rather one too many: the
 * feature itself knows the time, and has the last word with `pending`.
 */
export function begunIn({
  residents = [],
  benefits,
  insurance,
  offices = {},
  tax,
}: Begun): Array<Parked> {
  const { asked, papers = [], permits = [], readyAt } = offices
  const begun: Partial<Record<Parked, boolean>> = {
    // Over once the last day has been fetched.
    benefits: Object.values(benefits?.papers ?? {}).some(
      ({ state, nextAt = 0, endsAt = Infinity }) =>
        state !== 'granted' || nextAt < endsAt,
    ),
    insurance: Object.values(insurance?.players ?? {}).some(({ bill }) => bill),
    offices:
      (asked !== undefined || papers.length > 0 || readyAt !== undefined) &&
      !residents.every((id) => permits.some((one) => one === id)),
    tax: tax?.sent !== undefined,
  }
  return PARKED.filter((name) => isParked(name) && begun[name])
}
