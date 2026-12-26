import { v } from 'convex/values'

export const heidepark = {
  rollerCoasterRide: {
    userId: v.optional(v.id('users')),
    happenedAt: v.optional(v.number()),
    toldAt: v.optional(v.number()),
  },
}
