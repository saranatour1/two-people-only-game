import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const RING = 25
export const REGISTRY_FEE = 40
export const VOW_WAITS_MS = 60_000
export const REGISTRY = { x: -5.5, z: 58 } as const
export const REGISTRY_REACH = 6

export const REASONS_TO_MARRY = {
  love: { offer: 'For love', says: 'for love' },
  tax: { offer: 'For the tax class', says: 'for the tax class' },
} as const
export type Why = keyof typeof REASONS_TO_MARRY

export const taxClassValidator = v.union(
  v.literal('I'),
  v.literal('III'),
  v.literal('IV'),
  v.literal('V'),
)
export type TaxClass = Infer<typeof taxClassValidator>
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
  wedding: v.optional(v.boolean()),
})

export const home = v.object({
  ask: v.optional(askValidator),
  engaged: v.optional(v.object({ why: whyValidator, at: v.number() })),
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

export const keeps = v.object({})

export function taxClassOf(
  family: Pick<Family, 'married'> | undefined,
  userId: string,
  residents: number,
): TaxClass {
  const married = family?.married
  if (!married || residents < 2) return 'I'
  return !married.top ? 'IV' : married.top === userId ? 'III' : 'V'
}

export const wages = (
  gross: number,
  userId: string,
  {
    family,
    residents = [],
  }: { family?: Family; residents?: ReadonlyArray<string> },
) => takeHome(gross, taxClassOf(family, userId, residents.length))
