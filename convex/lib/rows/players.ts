import { v } from 'convex/values'

const user = { userId: v.id('users') }

export const players = {
  condition: {
    ...user,
    health: v.optional(v.number()),
    asleepSince: v.optional(v.number()),
    shiftEndsAt: v.optional(v.number()),
    collapsedAt: v.optional(v.number()),
    hospitalEndsAt: v.optional(v.number()),
    deathEndsAt: v.optional(v.number()),
    jailEndsAt: v.optional(v.number()),
  },
  food: { ...user, level: v.number(), measuredAt: v.number() },
  offence: {
    ...user,
    name: v.string(),
    happenedAt: v.number(),
    position: v.number(),
  },
}
