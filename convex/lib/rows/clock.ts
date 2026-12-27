import { v } from 'convex/values'

export const clock = {
  state: {
    isRunning: v.boolean(),
    pausedAt: v.optional(v.number()),
    aheadMs: v.optional(v.number()),
    racesSince: v.optional(v.number()),
  },
}
