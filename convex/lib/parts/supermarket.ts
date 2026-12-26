import type { supermarket as rows } from '../rows/supermarket.ts'
import type { Infer } from 'convex/values'
import type { home } from '../store.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const supermarket = definePart<Infer<typeof home>, typeof rows>({
  toRows: ({ basket = [] }) => ({
    thingInBasket: basket.map((itemId, position) => ({ itemId, position })),
  }),
  fromRows: ({ thingInBasket }) => ({
    basket: inOrder(thingInBasket).map(({ itemId }) => itemId),
  }),
})
