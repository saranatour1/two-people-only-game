/** Seconds between two pictures of something that hardly moves. */
export const LAZY = 1 / 30
/**
 * Seconds between two pictures of what moves: every other one on a screen with
 * 120 frames a second or more, which costs half as much, and all of them below.
 */
export const SMOOTH = 0.0135
/** Screens are never exactly on time, and one frame more would be too late. */
const EARLY = 0.004

/** Whether something that is `since` seconds old has to be drawn again. */
export const isDue = (since: number, every: number) => since >= every - EARLY

/** Frames slower than this, a second and a half long, mean a slow computer. */
const SLOW_FRAME = 1 / 32
const PATIENCE = 45

/** Call it with how long each frame took. True once that is too long to play. */
export function strain() {
  let slow = 0
  return (delta: number) => {
    slow = delta > SLOW_FRAME ? slow + 1 : 0
    if (slow < PATIENCE) return false
    slow = 0
    return true
  }
}
