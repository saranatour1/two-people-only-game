import { v } from 'convex/values'

/** An open box on the floor of the flat. It stays until somebody picks it up. */
export const boxValidator = v.object({
  /** When it was put there. */
  since: v.number(),
})

const MINUTE = 60_000
/** Then a dog has seen enough of it, and only comes back now and then. */
export const DOG_LOVES_BOX_FOR_MS = 2 * MINUTE
/** For this long, no lap is as good as a new box. */
export const CAT_SKIPS_LAPS_MS = 20 * MINUTE

/** Whether it has nowhere else to be. A cat never has. */
export const sitsInBox = (species: string, since: number, now: number) =>
  species === 'cat' || now - since < DOG_LOVES_BOX_FOR_MS

/** Whether it would rather sit in the box than on you. */
export const prefersBox = (species: string, since: number, now: number) =>
  now - since < (species === 'cat' ? CAT_SKIPS_LAPS_MS : DOG_LOVES_BOX_FOR_MS)
