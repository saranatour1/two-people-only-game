import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { home } from '../store.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const supermarket = definePart<Infer<typeof home>>()({
  kinds: {
    thingInBasket: { itemId: v.string(), position: v.number() },
  },
  toRows: ({ basket = [] }) => ({
    thingInBasket: basket.map((itemId, position) => ({ itemId, position })),
  }),
  fromRows: ({ thingInBasket }) => ({
    basket: inOrder(thingInBasket).map(({ itemId }) => itemId),
  }),
})
