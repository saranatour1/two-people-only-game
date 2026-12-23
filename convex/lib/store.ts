import { v } from 'convex/values'
import { findItem } from './catalog.ts'
import type { Item } from './catalog.ts'

/** Both of you fill the same basket, and it only has room for so much. */
export const MAX_BASKET = 12

export const home = v.object({
  /** Item ids, in the order they went in. */
  basket: v.optional(v.array(v.string())),
})

/** The basket as it would be on a receipt: each thing once, and how many. */
export function linesOf(
  basket: ReadonlyArray<string>,
): Array<{ item: Item; count: number }> {
  const counts = new Map<string, number>()
  for (const id of basket) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts].flatMap(([id, count]) => {
    const item = findItem(id)
    return item ? [{ item, count }] : []
  })
}

export const totalOf = (basket: ReadonlyArray<string>) =>
  linesOf(basket).reduce((sum, { item, count }) => sum + item.price * count, 0)

/** Takes one of something out again, the one that went in last. */
export function without(basket: ReadonlyArray<string>, itemId: string) {
  const at = basket.lastIndexOf(itemId)
  return at < 0 ? [...basket] : basket.toSpliced(at, 1)
}
