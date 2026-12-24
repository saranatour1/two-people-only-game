import { v } from 'convex/values'
import { GAME_HOUR } from './clock.ts'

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
  goneAt: v.number(),
  broken: v.optional(v.union(v.null(), crumbsValidator)),
})

export const howValidator = v.union(
  v.literal('smashed'),
  v.literal('dropped'),
  v.literal('knocked'),
)

export const GRANDMA_FURIOUS_FOR_MS = 3 * GAME_HOUR
export const BAKE_MS = 4 * GAME_HOUR
export const CRUMBS_LIE_FOR_MS = GAME_HOUR
export const APOLOGY_COSTS = 12
export const COOKIE_HEALS = 10

export const areCookiesOut = (
  cookies: { goneAt: number } | null,
  now: number,
) => !cookies || now - cookies.goneAt >= BAKE_MS

export const OUTBURSTS = [
  'MY COOKIES! ELEVEN! ELEVEN BUTTER COOKIES!',
  'I HEARD THAT! THE WHOLE STREET HEARD THAT!',
  'THAT WAS MY MOTHER’S PLATE! AND MY MOTHER’S RECIPE!',
] as const

export const RANTS = [
  'YOU! COOKIE BREAKER!',
  'DO NOT “MOIN” ME! I HAVE SEEN THE CRUMBS!',
  'I WAS UP AT FIVE FOR THOSE! AT FIVE!',
  'IN 41 YEARS NOBODY HAS BROKEN A COOKIE IN THIS HOUSE!',
  'I HAVE WRITTEN TO THE LANDLORD! BY HAND! IN CAPITALS!',
  'THE BAKER KNOWS! THE PHARMACIST KNOWS! EVERYBODY KNOWS!',
  'EVEN THE CAT IS ASHAMED OF YOU!',
] as const
