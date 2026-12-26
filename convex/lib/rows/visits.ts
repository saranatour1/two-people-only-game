import { v } from 'convex/values'

const neighbours = {
  neighbourHouseholdId: v.id('households'),
  neighbourFlat: v.number(),
}

export const visits = {
  knockByNeighbours: { ...neighbours, happenedAt: v.number() },
  guest: {
    userId: v.id('users'),
    ...neighbours,
    happenedAt: v.optional(v.number()),
    position: v.number(),
  },
  rangAtNeighbours: { neighbourFlat: v.number(), happenedAt: v.number() },
  toNeighbours: {
    userId: v.id('users'),
    ...neighbours,
    happenedAt: v.number(),
  },
}
