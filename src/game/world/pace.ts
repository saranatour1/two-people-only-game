/** Seconds between two pictures of something that hardly moves. */
export const HARDLY_MOVING_S = 1 / 30
/**
 * Seconds between two pictures of what moves: every other one on a screen with
 * 120 frames a second or more, which costs half as much, and all of them below.
 */
export const MOVING_S = 0.0135
/** Seconds between two pictures of a room where people only breathe. */
export const BREATHING_ROOM_S = 1 / 12
/**
 * Metres that something may be further on the next picture, at the distance of
 * the camera at home. That is about one dot, so nobody sees it jump.
 */
const MAX_HOP_M = 0.005
/** Seconds between two pictures of something that is so many metres a second fast. */
export const paceOf = (speed: number) =>
  Math.min(BREATHING_ROOM_S, Math.max(MOVING_S, MAX_HOP_M / speed))

/** Screens are never exactly on time, and one frame more would be too late. */
const SCREEN_EARLY_S = 0.004

/** Whether something that is `since` seconds old has to be drawn again. */
export const isDue = (since: number, every: number) =>
  since >= every - SCREEN_EARLY_S

/** Frames slower than this, a second and a half long, mean a slow computer. */
const SLOW_FRAME_S = 1 / 32
const PATIENCE = 45

/** Call it with how long each frame took. True once that is too long to play. */
export function strain() {
  let slow = 0
  return (delta: number) => {
    slow = delta > SLOW_FRAME_S ? slow + 1 : 0
    if (slow < PATIENCE) return false
    slow = 0
    return true
  }
}
