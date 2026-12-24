import type { DrinkId } from '../../../../convex/lib/drinks'

/** What you get at the pub. Bottles from the fridge are kitchen things. */
export const servedAs = (id: DrinkId) => `drinks-${id}`
export const isServed = (carrying: string | null) =>
  carrying?.startsWith('drinks-') ?? false
