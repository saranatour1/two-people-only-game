import { v } from 'convex/values'

export const petAt = {
  place: {
    name: v.union(
      v.literal('flat'),
      v.literal('lap'),
      v.literal('out'),
      v.literal('lost'),
      v.literal('grandma'),
    ),
    userId: v.optional(v.id('users')),
  },
}
