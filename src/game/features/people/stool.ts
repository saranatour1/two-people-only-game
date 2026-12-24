import type { Doing } from '../moves/moves'

export const STOOL = { x: -4.62, z: 0.85, height: 0.46 } as const
export const STOOL_BLOCK = {
  x: STOOL.x,
  z: STOOL.z,
  w: 0.36,
  d: 0.36,
  toe: 'stool',
} as const
export const BESIDE_STOOL = { x: STOOL.x + 0.6, z: STOOL.z } as const

export const RUNNING_FROM_SPEED = 3.2
const PLATE_SLIDES_AFTER_S = 0.3
const FALLS = 0.9

const SHAKES: ReadonlyArray<string> = [
  'jump',
  'roll',
  'hop',
  'toe',
  'dance',
  'clap',
]

export function balance(
  ran: number,
  { speed, doing }: { speed: number; doing: Pick<Doing, 'id'> | null },
  seconds: number,
): { ran: number; plate: 'fine' | 'slides' | 'falls' } {
  if (doing && SHAKES.includes(doing.id)) return { ran, plate: 'falls' }
  const next = Math.max(
    0,
    ran + (speed > RUNNING_FROM_SPEED ? seconds : -seconds),
  )
  return {
    ran: next,
    plate:
      next >= FALLS
        ? 'falls'
        : next >= PLATE_SLIDES_AFTER_S
          ? 'slides'
          : 'fine',
  }
}
