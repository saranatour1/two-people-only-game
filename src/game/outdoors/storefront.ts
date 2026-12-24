import { Frame, rectangle } from './frame.ts'

/**
 * The front of the supermarket, which looks north over the car park. u runs
 * from left to right for somebody walking up to the door, v out towards them.
 */
export const STORE_FRONT = new Frame([-304.1, 232], [-377.2, 223.4])

/** Two brick gables stand out in front of the hall, with windows down to the ground. */
export const GABLES = [
  [12, 20.4],
  [32.6, 41],
] as const
export const GABLE_DEPTH = [-6, 2.6] as const

/** The dark porch between them, and the glass doors in the middle of it. */
export const PORCH = { from: 20.4, to: 32.6, out: 0.55 }
export const DOORWAY = { from: 23.8, to: 29.2, tall: 2.85, out: 0.6 }

/** What holds up the canopy and the name, and the lamps by the parked cars. */
export const CANOPY_POSTS = { from: 21, to: 32, out: 7.6 }
export const LAMP_POSTS = [
  [13, 9.5],
  [40, 9.5],
] as const

/** What is built on in front of the outline that open data has of the hall. */
export const ANNEXES = [
  ...GABLES.map((u) => rectangle(STORE_FRONT, u, GABLE_DEPTH)),
  rectangle(STORE_FRONT, [PORCH.from, PORCH.to], [-1, DOORWAY.out + 0.2]),
]
