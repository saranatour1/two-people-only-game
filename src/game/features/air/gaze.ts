import type { WindowIs } from '../../../../convex/lib/air'
import { LIVING_ROOM_WINDOW } from '../../outdoors/places.ts'

export const gaze = { right: 0, up: 0 }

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
export function lookAtPointer(window: WindowIs, across: number, up: number) {
  const most = limitsOf(window)
  lookTo(window, across * most.right, up * (up > 0 ? most.up : most.down))
}

const OUT = {
  x: Math.sin(LIVING_ROOM_WINDOW.turn),
  z: Math.cos(LIVING_ROOM_WINDOW.turn),
}
const SIDE = { x: -OUT.z, z: OUT.x }

export function eyesAt(
  window: WindowIs,
  { right, up }: { right: number; up: number },
) {
  const lean = Math.min(1, Math.abs(right) / LIMITS.out.right)
  const ahead = window === 'open' ? 0.02 + lean * 0.42 : -0.95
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
