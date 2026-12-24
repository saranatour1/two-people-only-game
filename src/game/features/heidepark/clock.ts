import { serverNow } from '../../clock'
import { frameTime } from '../../clock'

const MAX_DRIFT_MS = 40
let ahead: number | null = null

export function rideTime() {
  const now = serverNow() - performance.now()
  if (ahead === null || Math.abs(now - ahead) > MAX_DRIFT_MS) ahead = now
  return ahead + frameTime()
}
