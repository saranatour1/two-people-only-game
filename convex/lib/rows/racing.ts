import { v } from 'convex/values'

export const racing = {
  carRace: {
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
  },
  carRaceRound: {
    userId: v.id('users'),
    timeMs: v.optional(v.number()),
    gaveUp: v.optional(v.boolean()),
  },
  carRaceScore: {
    userId: v.id('users'),
    wins: v.number(),
    bestMs: v.optional(v.number()),
  },
}
