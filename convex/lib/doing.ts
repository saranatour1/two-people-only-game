import type { Player } from './users'
import type { Household } from './household'

export type Doing =
  'dead' | 'hospital' | 'down' | 'jail' | 'work' | 'asleep' | 'free'

export const isGone = (state: Doing) => state === 'dead' || state === 'hospital'

export type Times = {
  deadUntil?: number | null
  hospitalUntil?: number | null
  downAt?: number | null
  jailUntil?: number | null
  shiftEndsAt?: number | null
  asleepSince?: number | null
}

export function doing(
  times: Times | undefined,
  now: number,
): { state: Doing; until: number | null } {
  const { deadUntil, hospitalUntil, downAt, jailUntil } = times ?? {}
  const { shiftEndsAt, asleepSince } = times ?? {}
  if (deadUntil && deadUntil > now) return { state: 'dead', until: deadUntil }
  if (hospitalUntil && hospitalUntil > now)
    return { state: 'hospital', until: hospitalUntil }
  if (downAt) return { state: 'down', until: null }
  if (jailUntil && jailUntil > now) return { state: 'jail', until: jailUntil }
  if (shiftEndsAt && shiftEndsAt > now)
    return { state: 'work', until: shiftEndsAt }
  if (asleepSince) return { state: 'asleep', until: null }
  return { state: 'free', until: null }
}

export function doingOf(
  user: Pick<Player, '_id' | 'shift'>,
  household: Pick<Household<'players'>, 'players'>,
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

export function doingOnceBack(
  user: Pick<Player, '_id' | 'shift'>,
  household: Pick<Household<'players'>, 'players'>,
): { state: Doing; awayUntil: number } {
  const { deadUntil, hospitalUntil, jailUntil } =
    household.players?.[user._id] ?? {}
  const awayUntil = Math.max(deadUntil ?? 0, hospitalUntil ?? 0, jailUntil ?? 0)
  return { state: doingOf(user, household, awayUntil).state, awayUntil }
}

export const REFUSALS: Record<Exclude<Doing, 'free'>, string> = {
  dead: 'You are dead. It passes.',
  hospital: 'You are in hospital.',
  down: 'You are on the floor.',
  jail: 'You are in jail.',
  work: 'You are at work.',
  asleep: 'You are asleep.',
}
