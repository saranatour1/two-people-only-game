import type { Whose } from '../../world/touch'

export const tube: {
  whose: Whose | null
  squeezes: boolean
  isThere: boolean
  left: number
  meter: HTMLElement | null
} = { whose: null, squeezes: false, isThere: false, left: 1, meter: null }

export const licksNow = () =>
  tube.whose !== null && tube.isThere && tube.squeezes && tube.left > 0

export const LICKS_PER_SECOND = { cat: 3.4, dog: 2 } as const
