import { v } from 'convex/values'
import { findItem, itemName } from './catalog.ts'
import type { Item } from './catalog.ts'
import { FOOD, isOnlyFromRiver, isFood } from './kitchen.ts'

/** Both of you fill the same basket, and it only has room for so much. */
export const MAX_BASKET = 12

export const home = v.object({
  /** Item ids, in the order they went in. */
  basket: v.optional(v.array(v.string())),
})

/** Something the supermarket sells, for the pet or for you. */
export type Ware = {
  id: string
  price: number
  blurb: string
  /** How many you get for it. */
  pack: number
  /** Missing on what people eat. */
  item?: Item
}
export function wareOf(id: string): Ware | null {
  if (isOnlyFromRiver(id)) return null
  if (isFood(id)) {
    const { price, blurb, pack } = FOOD[id]
    return { id, price, blurb, pack }
  }
  const item = findItem(id)
  return item
    ? { id, price: item.price, blurb: item.blurb, pack: 1, item }
    : null
}
export const wareName = ({ id, item }: Ware, species: string) =>
  item ? itemName(item, species) : isFood(id) ? FOOD[id].name : id

/** The basket as it would be on a receipt: each thing once, and how many. */
export function receiptLines(
  basket: ReadonlyArray<string>,
): Array<{ ware: Ware; count: number }> {
  const counts = new Map<string, number>()
  for (const id of basket) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts].flatMap(([id, count]) => {
    const ware = wareOf(id)
    return ware ? [{ ware, count }] : []
  })
}

export const totalOf = (basket: ReadonlyArray<string>) =>
  receiptLines(basket).reduce(
    (sum, { ware, count }) => sum + ware.price * count,
    0,
  )

/** What it says on a receipt, and on a box: “3 × Tinned tuna, Robot mouse”. */
export const receiptText = (basket: ReadonlyArray<string>, species: string) =>
  receiptLines(basket)
    .map(
      ({ ware, count }) =>
        `${count > 1 ? `${count} × ` : ''}${wareName(ware, species)}`,
    )
    .join(', ')

/** Takes one of something out again, the one that went in last. */
export function withoutLastOf(basket: ReadonlyArray<string>, itemId: string) {
  const at = basket.lastIndexOf(itemId)
  return basket.filter((_, index) => index !== at)
}
