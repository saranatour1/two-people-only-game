export const REACH_PX = 46
const STILL_WITHIN = 0.2
const RUNS_FROM_PX = REACH_PX * 1.7

/** Where the knob goes, and where that sends you, for a thumb this far from where it came down. */
export function pushed(x: number, y: number) {
  const far = Math.hypot(x, y)
  const share = Math.min(1, far / REACH_PX)
  const [right, down] = far ? [(x / far) * share, (y / far) * share] : [0, 0]
  const goes = share > STILL_WITHIN
  return {
    knob: { x: right * REACH_PX, y: down * REACH_PX },
    right: goes ? right : 0,
    up: goes ? -down : 0,
    runs: far > RUNS_FROM_PX,
  }
}
