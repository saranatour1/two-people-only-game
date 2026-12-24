import { v } from 'convex/values'
import { GAME_HOUR } from './clock.ts'

/** Grandma's cookies, which cool on a stool beside her door. */

const breakPlace = v.union(
  v.literal('flat'),
  v.literal('stairs'),
  v.literal('town'),
)
export const crumbsValidator = v.object({
  place: breakPlace,
  x: v.number(),
  z: v.number(),
})
export const cookiesValidator = v.object({
  /** When the last plate was eaten or broken. */
  goneAt: v.number(),
  /** Where it broke, if it did, and not where nobody sees the crumbs. */
  broken: v.optional(v.union(v.null(), crumbsValidator)),
})

export const howValidator = v.union(
  v.literal('smashed'),
  v.literal('dropped'),
  v.literal('knocked'),
)

/** How long she is furious, and how long until the next plate is out. */
export const GRANDMA_FURIOUS_FOR_MS = 3 * GAME_HOUR
export const BAKE_MS = 4 * GAME_HOUR
/** Then she has swept up, and told you so. */
export const CRUMBS_LIE_FOR_MS = GAME_HOUR
/** What an apology costs, in whole euros. She has a receipt. */
export const APOLOGY_COSTS = 12
/** What her cookies do for whoever brings them in. */
export const COOKIE_HEALS = 10

/** Whether a plate is out there. */
export const areCookiesOut = (
  cookies: { goneAt: number } | null,
  now: number,
) => !cookies || now - cookies.goneAt >= BAKE_MS

/** The first thing she shouts, whoever is there to hear it. */
export const OUTBURSTS = [
  'MY COOKIES! ELEVEN! ELEVEN BUTTER COOKIES!',
  'I HEARD THAT! THE WHOLE STREET HEARD THAT!',
  'THAT WAS MY MOTHER’S PLATE! AND MY MOTHER’S RECIPE!',
] as const

/** What she shouts at whoever did it, every time she sees them. */
export const RANTS = [
  'YOU! COOKIE BREAKER!',
  'DO NOT “MOIN” ME! I HAVE SEEN THE CRUMBS!',
  'I WAS UP AT FIVE FOR THOSE! AT FIVE!',
  'IN 41 YEARS NOBODY HAS BROKEN A COOKIE IN THIS HOUSE!',
  'I HAVE WRITTEN TO THE LANDLORD! BY HAND! IN CAPITALS!',
  'THE BAKER KNOWS! THE PHARMACIST KNOWS! EVERYBODY KNOWS!',
  'EVEN THE CAT IS ASHAMED OF YOU!',
] as const
