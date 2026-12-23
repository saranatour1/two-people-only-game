import { asset } from '~/assets'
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
export const BOARD = { x: -4.88, z: 1.35 } as const

/** How far apart the hands are around a piece, and how far it is lifted. */
const HELD: Record<string, { width: number; lift?: number }> = {
  cone: { width: 0.17 },
  card: { width: 0.21 },
  gnome: { width: 0.17 },
  dough: { width: 0.15 },
  'device-modem': { width: 0.3, lift: 0.06 },
  'device-cassette': { width: 0.21 },
  'device-pager': { width: 0.17, lift: 0.05 },
  'device-phone': { width: 0.09 },
  'device-radio': { width: 0.33 },
  'device-tv': { width: 0.27 },
  'ai-speaker': { width: 0.14 },
  'ai-toothbrush': { width: 0.09 },
  'ai-prompt': { width: 0.3 },
  'ai-toaster': { width: 0.29 },
  'ai-robot': { width: 0.22 },
  'ai-gpu': { width: 0.32 },
}
export function heldAt(pieceId: string) {
  // Cones, cards, gnomes and jars are all built alike.
  const { width, lift = 0 } = HELD[pieceId] ?? HELD[pieceId.split('-')[0]]
  return { width, lift }
}

/** Drawn from the 3D models, for the screen and the cork board. */
export const pictureOf = (pieceId: string) =>
  asset(`/obsessions/${pieceId}.webp`)
