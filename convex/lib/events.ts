const MINUTE = 60_000
/** Something happens every few minutes while someone is playing. */
export const EVENT_GAP_MS = { min: 3 * MINUTE, max: 8 * MINUTE } as const

/** `random` is a number from 0 to 1, as Math.random gives it. */
export function nextEventTime(now: number, random: number): number {
  return now + EVENT_GAP_MS.min + random * (EVENT_GAP_MS.max - EVENT_GAP_MS.min)
}

/** How soon to try again when both are asleep, at work, or worse. */
export const RETRY_WHEN_NOBODY_IS_UP_MS = MINUTE
