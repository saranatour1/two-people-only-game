import type { WindowIs } from '../../../../convex/lib/air'
import { LIVING_ROOM_WINDOW } from '../../outdoors/places.ts'

/**
 * Where you look while you look out, in radians from straight ahead: to the
 * right, and up. It changes on every frame, so it lives outside React.
 */
export const gaze = { right: 0, up: 0 }

/** With your head out of the window you can look along the wall. */
const LIMITS = {
  out: { right: 1.5, up: 0.45, down: 0.75 },
  in: { right: 0.36, up: 0.28, down: 0.42 },
}
const limitsOf = (window: WindowIs) =>
  window === 'open' ? LIMITS.out : LIMITS.in

const within = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value))

export function lookTo(window: WindowIs, right: number, up: number) {
  const most = limitsOf(window)
  gaze.right = within(right, -most.right, most.right)
  gaze.up = within(up, -most.down, most.up)
}
/** The same from where the mouse is, from -1 to 1 both ways. */
export function lookAtPointer(window: WindowIs, across: number, up: number) {
  const most = limitsOf(window)
  lookTo(window, across * most.right, up * (up > 0 ? most.up : most.down))
}

const OUT = {
  x: Math.sin(LIVING_ROOM_WINDOW.turn),
  z: Math.cos(LIVING_ROOM_WINDOW.turn),
}
/** To your right, along the wall. */
const SIDE = { x: -OUT.z, z: OUT.x }

/**
 * Where your eyes are in the town, and the way they look. Behind the glass while
 * the window is shut, and out in the fresh air while it is open: further the more
 * you want to see of the wall beside you.
 */
export function eyesAt(
  window: WindowIs,
  { right, up }: { right: number; up: number },
) {
  const lean = Math.min(1, Math.abs(right) / LIMITS.out.right)
  const ahead = window === 'open' ? 0.02 + lean * 0.42 : -0.95
  // Only its right half opens.
  const aside = window === 'open' ? 0.45 : 0
  const turn = LIVING_ROOM_WINDOW.turn - right
  return {
    x: LIVING_ROOM_WINDOW.x + OUT.x * ahead + SIDE.x * aside,
    y: LIVING_ROOM_WINDOW.y + 0.05,
    z: LIVING_ROOM_WINDOW.z + OUT.z * ahead + SIDE.z * aside,
    way: {
      x: Math.sin(turn) * Math.cos(up),
      y: Math.sin(up),
      z: Math.cos(turn) * Math.cos(up),
    },
  }
}
