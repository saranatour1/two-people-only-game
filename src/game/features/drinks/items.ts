import type { DrinkId } from '../../../../convex/lib/drinks'

export const servedAs = (id: DrinkId) => `drinks-${id}`
export const isServed = (carrying: string | null) =>
  carrying?.startsWith('drinks-') ?? false
