import { v } from 'convex/values'

export const tiergarten = {
  benchRest: {
    userId: v.id('users'),
    minutes: v.number(),
    measuredAt: v.number(),
  },
}
