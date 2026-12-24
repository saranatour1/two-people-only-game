import { asset } from '~/assets'
export const SHELF = {
  z: 2.3,
  top: 0.68,
  one: [{ x: 6.74, y: 1 }],
  two: [
    { x: 6.86, y: 1 },
    { x: 6.56, y: 1.3 },
  ],
} as const

export const BOARD = { x: -4.88, z: 1.35 } as const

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
  const { width, lift = 0 } = HELD[pieceId] ?? HELD[pieceId.split('-')[0]]
  return { width, lift }
}

export const pictureOf = (pieceId: string) =>
  asset(`/obsessions/${pieceId}.webp`)
