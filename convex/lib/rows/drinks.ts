import { v } from 'convex/values'

export const drinks = {
  drunkenness: {
    userId: v.id('users'),
    level: v.number(),
    measuredAt: v.number(),
  },
}
