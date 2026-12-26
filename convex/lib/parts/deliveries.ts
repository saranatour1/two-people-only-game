import type { deliveries as rows } from '../rows/deliveries.ts'
import type { Delivery } from '../things.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const deliveries = definePart<Array<Delivery>, typeof rows>({
  empty: () => [],
  toRows: (items) => ({
    item: items.map(({ id, itemId, arrivesAt }, position) => ({
      code: id,
      position,
      itemId,
      arrivesAt,
    })),
  }),
  fromRows: ({ item }) =>
    inOrder(item).map(({ code, itemId, arrivesAt }) => ({
      id: code,
      itemId,
      arrivesAt,
    })),
})
