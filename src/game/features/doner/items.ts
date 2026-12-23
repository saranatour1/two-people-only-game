import type { BreadId } from '../../../../convex/lib/doner'

const PREFIX = 'doner-'
/** How much of it is gone. Both browsers know from the name of the item. */
export const BITES = [0, 1, 2] as const
export type Bites = (typeof BITES)[number]

export const itemOf = (bread: BreadId, bites: Bites = 0) =>
  `${PREFIX}${bread}-${bites}`
export const isDoner = (carrying: string | null) =>
  carrying?.startsWith(PREFIX) ?? false
