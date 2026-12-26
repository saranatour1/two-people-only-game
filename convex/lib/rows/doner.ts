import { v } from 'convex/values'
import { orderValidator, shopValidator } from '../doner.ts'

const user = { userId: v.id('users') }
const { bread, filling, sauces } = orderValidator.fields

export const doner = {
  inHand: {
    ...user,
    bread,
    filling,
    sauces,
    hasOnions: v.boolean(),
    hasExtra: v.boolean(),
    shop: shopValidator,
    madeAt: v.number(),
  },
  eaten: { ...user, happenedAt: v.number(), hasGarlic: v.boolean() },
  stampCard: {
    count: v.optional(v.number()),
    shop: v.optional(shopValidator),
    happenedAt: v.optional(v.number()),
  },
  news: { text: v.string(), happenedAt: v.number() },
}
