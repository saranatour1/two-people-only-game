import { v } from 'convex/values'

export const boxValidator = v.object({
  since: v.number(),
})

const MINUTE = 60_000
export const DOG_LOVES_BOX_FOR_MS = 2 * MINUTE
export const CAT_SKIPS_LAPS_MS = 20 * MINUTE

export const sitsInBox = (species: string, since: number, now: number) =>
  species === 'cat' || now - since < DOG_LOVES_BOX_FOR_MS

export const prefersBox = (species: string, since: number, now: number) =>
  now - since < (species === 'cat' ? CAT_SKIPS_LAPS_MS : DOG_LOVES_BOX_FOR_MS)
