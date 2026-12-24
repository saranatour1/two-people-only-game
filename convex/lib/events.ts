const MINUTE = 60_000
export const EVENT_GAP_MS = { min: 3 * MINUTE, max: 8 * MINUTE } as const

export function nextEventTime(now: number, random: number): number {
  return now + EVENT_GAP_MS.min + random * (EVENT_GAP_MS.max - EVENT_GAP_MS.min)
}

export const RETRY_WHEN_NOBODY_IS_UP_MS = MINUTE
