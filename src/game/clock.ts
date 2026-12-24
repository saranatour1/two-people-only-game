/** How far this computer's clock is behind the server's, in milliseconds. */
let behindServerMs = 0
const SLOW_ANSWER_MS = 3_000

/**
 * The time of this frame, counted like `performance.now()`. Whoever asks a little
 * later still gets the same, or people would tremble in their seats.
 */
export const frameTime = () => Number(document.timeline.currentTime ?? 0)

/** The server's time. Everything that ends at a stored moment is measured with it. */
export const serverNow = () => Date.now() + behindServerMs

/**
 * `time` is what the server answered to a question asked at `askedAt`. False if
 * that took too long to say anything.
 */
export function setServerTime(time: number, askedAt: number): boolean {
  const answeredAt = Date.now()
  // It waited for a lost connection or a sleeping laptop, so it says little.
  if (answeredAt - askedAt > SLOW_ANSWER_MS) return false
  // The answer took half of the way there and back.
  behindServerMs = time - (askedAt + answeredAt) / 2
  return true
}
