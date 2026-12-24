export const HARDLY_MOVING_S = 1 / 30
export const MOVING_S = 0.0135
export const BREATHING_ROOM_S = 1 / 12
const MAX_HOP_M = 0.005
export const paceOf = (speed: number) =>
  Math.min(BREATHING_ROOM_S, Math.max(MOVING_S, MAX_HOP_M / speed))

const SCREEN_EARLY_S = 0.004

export const isDue = (since: number, every: number) =>
  since >= every - SCREEN_EARLY_S

const SLOW_FRAME_S = 1 / 32
const PATIENCE = 45

export function strain() {
  let slow = 0
  return (delta: number) => {
    slow = delta > SLOW_FRAME_S ? slow + 1 : 0
    if (slow < PATIENCE) return false
    slow = 0
    return true
  }
}
