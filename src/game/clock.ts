let behindServerMs = 0
const SLOW_ANSWER_MS = 3_000

export const frameTime = () => Number(document.timeline.currentTime ?? 0)

export const serverNow = () => Date.now() + behindServerMs

export function setServerTime(time: number, askedAt: number): boolean {
  const answeredAt = Date.now()
  if (answeredAt - askedAt > SLOW_ANSWER_MS) return false
  behindServerMs = time - (askedAt + answeredAt) / 2
  return true
}
