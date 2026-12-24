export const LATE_AFTER_MS = 1_000
export const PROMPT_WITHIN_MS = 750
export const PROMPT_BEFORE_TRUSTED = 3
const WAYS_PER_ANSWER = 2
const QUICKEST_REMEMBERED_FOR_MS = 60_000

export function newDelivery() {
  let isLate = false
  let promptInARow = 0
  const fail = () => {
    isLate = true
    promptInARow = 0
  }
  const took = (ms: number) => {
    if (ms > LATE_AFTER_MS) return fail()
    promptInARow = ms > PROMPT_WITHIN_MS ? 0 : promptInARow + 1
    if (promptInARow >= PROMPT_BEFORE_TRUSTED) isLate = false
  }
  return {
    isLate: () => isLate,
    fail,
    took,
    cameLater: (ms: number) => took(ms * WAYS_PER_ANSWER),
    hasWaited(ms: number) {
      if (ms > LATE_AFTER_MS) fail()
    },
  }
}

export function newDelays() {
  let ways: Array<{ at: number; took: number }> = []
  return (took: number, at: number) => {
    ways = ways.filter((way) => way.at > at - QUICKEST_REMEMBERED_FOR_MS)
    ways.push({ at, took })
    return took - Math.min(...ways.map((way) => way.took))
  }
}
