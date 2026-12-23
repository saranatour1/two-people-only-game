import type { Doc } from '../_generated/dataModel'

/** What a player is doing right now. The first one that applies wins. */
export type Doing = 'dead' | 'jail' | 'work' | 'asleep' | 'free'

/** The times stored for a player. The browser gets them with null for "not set". */
export type Times = {
  deadUntil?: number | null
  jailUntil?: number | null
  shiftEndsAt?: number | null
  asleepSince?: number | null
}

/**
 * Worked out from stored times, so jail and death end by themselves. `until` is
 * null for sleeping and for being free, which have no end.
 */
export function doing(
  times: Times | undefined,
  now: number,
): { state: Doing; until: number | null } {
  const { deadUntil, jailUntil, shiftEndsAt, asleepSince } = times ?? {}
  if (deadUntil && deadUntil > now) return { state: 'dead', until: deadUntil }
  if (jailUntil && jailUntil > now) return { state: 'jail', until: jailUntil }
  if (shiftEndsAt && shiftEndsAt > now)
    return { state: 'work', until: shiftEndsAt }
  if (asleepSince) return { state: 'asleep', until: null }
  return { state: 'free', until: null }
}

/**
 * The same, for a player as the server knows them. It reads the shift itself and
 * not the copy, and a shift lasts until it is paid, even if that is a bit late.
 */
export function doingOf(
  user: Pick<Doc<'users'>, '_id' | 'shift'>,
  household: Pick<Doc<'households'>, 'players'>,
  now: number,
): { state: Doing; until: number | null } {
  return doing(
    {
      ...household.players?.[user._id],
      shiftEndsAt: user.shift && Math.max(user.shift.endsAt, now + 1),
    },
    now,
  )
}

/** Why someone who is not free cannot do things around the house. */
export const REFUSALS: Record<Exclude<Doing, 'free'>, string> = {
  dead: 'You are dead. It passes.',
  jail: 'You are in jail.',
  work: 'You are at work.',
  asleep: 'You are asleep.',
}
