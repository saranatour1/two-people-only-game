/** The boards on the low cabinet. `top` is the top of the cabinet itself. */
export const SHELF = {
  z: 2.3,
  top: 0.68,
  one: [{ x: 6.74, y: 1 }],
  two: [
    { x: 6.86, y: 1 },
    { x: 6.56, y: 1.3 },
  ],
} as const

/** The cork board on the landing, on the wall at the far end. */
export const BOARD = { x: -4.88, z: -0.75 } as const

/** Drawn from the 3D models, for the screen and the cork board. */
export const pictureOf = (pieceId: string) => `/obsessions/${pieceId}.webp`
