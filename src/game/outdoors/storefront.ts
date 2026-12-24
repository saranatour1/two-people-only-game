import { Frame, rectangle } from './frame.ts'

export const STORE_FRONT = new Frame([-304.1, 232], [-377.2, 223.4])

export const GABLES = [
  [12, 20.4],
  [32.6, 41],
] as const
export const GABLE_DEPTH = [-6, 2.6] as const

export const PORCH = { from: 20.4, to: 32.6, out: 0.55 }
export const DOORWAY = { from: 23.8, to: 29.2, tall: 2.85, out: 0.6 }

export const CANOPY_POSTS = { from: 21, to: 32, out: 7.6 }
export const LAMP_POSTS = [
  [13, 9.5],
  [40, 9.5],
] as const

export const ANNEXES = [
  ...GABLES.map((u) => rectangle(STORE_FRONT, u, GABLE_DEPTH)),
  rectangle(STORE_FRONT, [PORCH.from, PORCH.to], [-1, DOORWAY.out + 0.2]),
]
