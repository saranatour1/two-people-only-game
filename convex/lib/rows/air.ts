import { v } from 'convex/values'
import { windowIs } from '../air.ts'

export const air = {
  now: {
    window: v.optional(windowIs),
    openedAt: v.optional(v.number()),
    freshWhenOpened: v.optional(v.number()),
    heating: v.optional(v.number()),
    heatedByUserId: v.optional(v.id('users')),
    degrees: v.optional(v.number()),
    fresh: v.optional(v.number()),
    measuredAt: v.optional(v.number()),
  },
  armchair: {
    isAside: v.optional(v.boolean()),
    movedByUserId: v.optional(v.id('users')),
    movedAt: v.optional(v.number()),
  },
  news: {
    userId: v.optional(v.id('users')),
    text: v.string(),
    happenedAt: v.number(),
  },
}
