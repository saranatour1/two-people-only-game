import { serverNow } from '../../clock'
import { frameTime } from '../../clock'

/** Milliseconds that the two clocks may drift before it shows. */
const MAX_DRIFT_MS = 40
let ahead: number | null = null

/**
 * The server's time in this frame. It is the same for everybody who asks while
 * the frame is drawn, or people would tremble in a train that does 100 km/h.
 */
export function rideTime() {
  const now = serverNow() - performance.now()
  if (ahead === null || Math.abs(now - ahead) > MAX_DRIFT_MS) ahead = now
  return ahead + frameTime()
}
