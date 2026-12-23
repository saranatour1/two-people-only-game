const MINUTE = 60_000
/** Something happens every few minutes while someone is playing. */
export const EVENT_GAP_MS = { min: 3 * MINUTE, max: 8 * MINUTE } as const

/** `random` is a number from 0 to 1, as Math.random gives it. */
export function nextEventTime(now: number, random: number): number {
  return now + EVENT_GAP_MS.min + random * (EVENT_GAP_MS.max - EVENT_GAP_MS.min)
}

/**
 * What a check-in means for the next event. A new flat, and one that nobody was
 * playing in, get a few quiet minutes first.
 */
export function eventStep({
  nextEventAt,
  wasEmpty,
  free,
  now,
}: {
  nextEventAt: number | undefined
  wasEmpty: boolean
  free: boolean
  now: number
}): 'postpone' | 'wait' | 'happen' {
  if (nextEventAt === undefined || wasEmpty) return 'postpone'
  return free && nextEventAt <= now ? 'happen' : 'wait'
}
