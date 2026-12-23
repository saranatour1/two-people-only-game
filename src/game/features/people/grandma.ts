/** Her bay window hangs on the front of your building, on the first floor. */
export const WINDOW = {
  x: 26.06,
  z: 53,
  y: 2.95,
  /** Out of the wall and over the street. */
  turn: -1.386,
  /** Where you stand to talk up to her. */
  below: { x: 22.3, z: 56.4 },
} as const

/** Her front door, on your landing. */
export const DOORWAY = { x: -4.88, z: -0.56 } as const
/** Where she stands in it, and what she takes up of the landing. */
export const HER = { x: -4.58, z: -0.56, turn: Math.PI / 2 } as const
export const HER_BLOCK = { x: -4.65, z: -0.56, w: 0.5, d: 0.6 } as const
