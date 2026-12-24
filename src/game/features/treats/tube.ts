import type { Whose } from '../../world/touch'

/**
 * The cream tube that somebody holds out. The pet, the hand and the scene all
 * read it on every frame, so it lives outside React like `walker`.
 */
export const tube: {
  /** Whose hand it is in. Null while nobody holds one out. */
  whose: Whose | null
  squeezes: boolean
  /** The pet has arrived and sits in front of it. */
  isThere: boolean
  /** How much is still in it, from 1 to 0. */
  left: number
  /** Shows that on your screen. */
  meter: HTMLElement | null
} = { whose: null, squeezes: false, isThere: false, left: 1, meter: null }

/** Whether the pet is at it right now. */
export const licksNow = () =>
  tube.whose !== null && tube.isThere && tube.squeezes && tube.left > 0

/** Licks a second. A dog takes its time over each, because each is huge. */
export const LICKS_PER_SECOND = { cat: 3.4, dog: 2 } as const
