import { v } from 'convex/values'

export const deliveries = {
  item: {
    code: v.string(),
    position: v.number(),
    itemId: v.string(),
    arrivesAt: v.number(),
  },
}
