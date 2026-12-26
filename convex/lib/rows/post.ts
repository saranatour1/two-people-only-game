import { v } from 'convex/values'

export const post = {
  missedParcel: {
    text: v.optional(v.string()),
    happenedAt: v.optional(v.number()),
  },
  thingAtPostOffice: { itemId: v.string(), position: v.number() },
}
