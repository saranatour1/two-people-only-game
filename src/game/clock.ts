import { homeTime } from '../../convex/lib/clock.ts'
import type { Clock } from '../../convex/lib/clock.ts'

let behindServerMs = 0
let homeClock: Clock | undefined
const SLOW_ANSWER_MS = 3_000

export const frameTime = () => Number(document.timeline.currentTime ?? 0)

export const serverNow = () => Date.now() + behindServerMs

export const timeAtHome = (at: number) => homeTime(homeClock, at)

export function setHomeClock(clock: Clock | undefined) {
  homeClock = clock
}

export function setServerTime(time: number, askedAt: number): boolean {
  const answeredAt = Date.now()
  if (answeredAt - askedAt > SLOW_ANSWER_MS) return false
  behindServerMs = time - (askedAt + answeredAt) / 2
  return true
}
