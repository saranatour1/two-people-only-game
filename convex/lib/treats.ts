import type { GenericId } from 'convex/values'
import { HOLD_MS } from './care.ts'
import type { Tube } from './care'

/**
 * Cream out of a tube, which the pet licks out of your hand. It counts for
 * whoever holds the tube, but it does not want the next one right away, and the
 * third of an evening counts for nothing: see `licked` in favourite.ts.
 */

const SECOND = 1_000

/** How long you have to squeeze until a tube is empty. Dogs do not savour. */
export const EMPTY_AFTER_MS = { cat: 6 * SECOND, dog: 2.5 * SECOND } as const
/** Browsers are late and clocks differ, but nobody is twice as fast. */
const FASTEST_SHARE_OF_TIME = 0.5
/** It wants no more for this long, whoever offers it. */
export const NEXT_TREAT_AFTER_MS = 4 * 60 * SECOND
/** How long it looks at you after the last drop. */
export const HOPES_FOR_MORE_MS = 4 * SECOND
/** What one does to how much it loves the two of you. */
export const AFFECTION_FROM_TREAT = 3

/** What of `care` in the flat this is about. */
type Stored = { tube?: Tube; treatedAt?: number; crossUntil?: number }

/** The one it is busy with. */
export const tubeHeldOutAt = ({ tube }: Stored, now: number) =>
  tube && tube.until > now ? tube : null

/** Why it does not want one from you now. Null when it does. */
export function whyItRefuses(
  care: Stored,
  userId: GenericId<'users'>,
  now: number,
): 'cross' | 'again' | 'busy' | null {
  if ((care.crossUntil ?? 0) > now) return 'cross'
  if (now - (care.treatedAt ?? -Infinity) < NEXT_TREAT_AFTER_MS) return 'again'
  const tube = tubeHeldOutAt(care, now)
  return tube && tube.by !== userId ? 'busy' : null
}

/** Holding it out, or still doing so. */
export function withTubeHeldOut(
  care: Stored,
  userId: GenericId<'users'>,
  now: number,
): Tube {
  const tube = tubeHeldOutAt(care, now)
  return {
    by: userId,
    since: tube?.by === userId ? tube.since : now,
    until: now + HOLD_MS,
  }
}

/** Whether you have held it out for long enough to have emptied it. */
export function canHaveEmptiedTube(
  care: Stored,
  userId: GenericId<'users'>,
  species: 'cat' | 'dog',
  now: number,
) {
  const tube = tubeHeldOutAt(care, now)
  return (
    tube?.by === userId &&
    now - tube.since >= EMPTY_AFTER_MS[species] * FASTEST_SHARE_OF_TIME
  )
}
