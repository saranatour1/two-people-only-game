import { v } from 'convex/values'
import { findItem, itemName } from './catalog.ts'
import type { Item } from './catalog.ts'
import { FOOD, isOnlyFromRiver, isFood } from './kitchen.ts'

export const MAX_BASKET = 12

export const home = v.object({
  basket: v.optional(v.array(v.string())),
})

export type Ware = {
  id: string
  price: number
  blurb: string
  pack: number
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

export const receiptText = (basket: ReadonlyArray<string>, species: string) =>
  receiptLines(basket)
    .map(
      ({ ware, count }) =>
        `${count > 1 ? `${count} × ` : ''}${wareName(ware, species)}`,
    )
    .join(', ')

export function withoutLastOf(basket: ReadonlyArray<string>, itemId: string) {
  const at = basket.lastIndexOf(itemId)
  return basket.filter((_, index) => index !== at)
}
