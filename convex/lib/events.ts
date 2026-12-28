import type { doing } from './doing.ts'

const MINUTE = 60_000
export const EVENT_GAP_MS = { min: 3 * MINUTE, max: 8 * MINUTE } as const

export const nextEventTime = (now: number, random: number): number =>
  Math.ceil(
    now + EVENT_GAP_MS.min + random * (EVENT_GAP_MS.max - EVENT_GAP_MS.min),
  )

export const LOOK_AGAIN_MS = {
  soon: MINUTE,
  whileAsleep: 5 * MINUTE,
} as const

export function timeSomebodyIsFree(
  busy: ReadonlyArray<ReturnType<typeof doing>>,
  now: number,
  random: number,
): number {
  const times = busy.map(({ state, until }) => {
    if (state === 'asleep') return now + LOOK_AGAIN_MS.whileAsleep
    return until ?? now
  })
  return Math.ceil(
    Math.max(now, Math.min(...times)) + random * LOOK_AGAIN_MS.soon,
  )
}
