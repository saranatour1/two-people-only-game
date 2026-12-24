import type { GenericId } from 'convex/values'
import { HOLD_MS } from './care.ts'
import type { Tube } from './care'

const SECOND = 1_000

export const EMPTY_AFTER_MS = { cat: 6 * SECOND, dog: 2.5 * SECOND } as const
const FASTEST_SHARE_OF_TIME = 0.5
export const NEXT_TREAT_AFTER_MS = 4 * 60 * SECOND
export const HOPES_FOR_MORE_MS = 4 * SECOND
export const AFFECTION_FROM_TREAT = 3

type Stored = { tube?: Tube; treatedAt?: number; crossUntil?: number }

export const tubeHeldOutAt = ({ tube }: Stored, now: number) =>
  tube && tube.until > now ? tube : null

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
