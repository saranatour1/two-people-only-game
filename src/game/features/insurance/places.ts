import { PRACTICE } from '../../../../convex/lib/insurance'

export const OUTSIDE_PRACTICE = {
  x: PRACTICE.x + Math.sin(PRACTICE.turn) * 4,
  z: PRACTICE.z + Math.cos(PRACTICE.turn) * 4,
  turn: PRACTICE.turn + Math.PI,
}
export const PRACTICE_BELL = {
  x: PRACTICE.x + Math.sin(PRACTICE.turn) * 0.8,
  z: PRACTICE.z + Math.cos(PRACTICE.turn) * 0.8,
}
