import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Marriage and German tax classes. Shared by the server and the client. All
 * prices are whole euros.
 */
// Marriage

export const RING = 25
export const REGISTRY_FEE = 40
/** How long the first “yes” waits at the registry office for the second. */
export const VOW_WAITS_MS = 60_000
/** The door of the registry office, for the server to check who is there. */
export const REGISTRY = { x: -5.5, z: 58 } as const
export const REGISTRY_REACH = 6

/** Friends marry too. The registrar does not ask twice. */
export const REASONS_TO_MARRY = {
  love: { offer: 'For love', says: 'for love' },
  tax: { offer: 'For the tax class', says: 'for the tax class' },
} as const
export type Why = keyof typeof REASONS_TO_MARRY

// Tax classes

/**
 * I: single. IV: married, both the same. III and V: married, and one of the two
 * gets most of the relief.
 */
export const taxClassValidator = v.union(
  v.literal('I'),
  v.literal('III'),
  v.literal('IV'),
  v.literal('V'),
)
export type TaxClass = Infer<typeof taxClassValidator>
/**
 * What is left of a shift, compared to class I. III and V only pay off when III
 * does nearly all of the work, as in real life.
 */
export const TAKE_HOME: Record<TaxClass, number> = {
  I: 1,
  III: 1.35,
  IV: 1.1,
  V: 0.75,
}
export const takeHome = (pay: number, taxClass: TaxClass) =>
  Math.round(pay * TAKE_HOME[taxClass])

export const askValidator = v.union(
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('marry'),
    why: v.union(v.literal('love'), v.literal('tax')),
  }),
  /** `top` gets class III. Without one, both are in class IV. */
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('classes'),
    top: v.optional(v.id('users')),
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('part'),
  }),
)
export type Ask = Infer<typeof askValidator>

export const whyValidator = v.union(v.literal('love'), v.literal('tax'))
export const newsValidator = v.object({
  text: v.string(),
  at: v.number(),
  /** Both just said yes. */
  wedding: v.optional(v.boolean()),
})

/** What a flat stores for the family. Every field must be optional. */
export const home = v.object({
  /** A question one of the two asked and the other has not answered. */
  ask: v.optional(askValidator),
  engaged: v.optional(v.object({ why: whyValidator, at: v.number() })),
  /** Who said yes first at the registry office. */
  vow: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  married: v.optional(
    v.object({
      why: whyValidator,
      at: v.number(),
      top: v.optional(v.id('users')),
    }),
  ),
  news: v.optional(newsValidator),
})
export type Family = Infer<typeof home>

/** What a player takes along to their next flat for the family. */
export const keeps = v.object({})

/** The tax class of someone who lives with `residents` people in all. */
export function taxClassOf(
  family: Pick<Family, 'married'> | undefined,
  userId: string,
  residents: number,
): TaxClass {
  const married = family?.married
  if (!married || residents < 2) return 'I'
  return !married.top ? 'IV' : married.top === userId ? 'III' : 'V'
}

/** What a player takes home for work that pays `gross`. Every job uses this. */
export const wages = (
  gross: number,
  userId: string,
  {
    family,
    residents = [],
  }: { family?: Family; residents?: ReadonlyArray<string> },
) => takeHome(gross, taxClassOf(family, userId, residents.length))
