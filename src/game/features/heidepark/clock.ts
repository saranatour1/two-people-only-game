import { frameTime, serverNow } from '../../clock'

const MAX_DRIFT_MS = 40
const JUMPS_BEYOND_MS = 3_000
const CATCHES_UP = 0.06
let ahead: number | null = null
let last = 0

export function rideTime() {
  const frame = frameTime()
  const drift = serverNow() - performance.now() - (ahead ?? 0)
  if (ahead === null || Math.abs(drift) > JUMPS_BEYOND_MS)
    ahead = drift + (ahead ?? 0)
  else if (Math.abs(drift) > MAX_DRIFT_MS)
    ahead +=
      Math.sign(drift) *
      Math.min(Math.abs(drift), Math.max(0, frame - last) * CATCHES_UP)
  last = frame
  return ahead + frame
}
