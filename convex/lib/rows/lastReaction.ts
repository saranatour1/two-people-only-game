import { v } from 'convex/values'
import { reactionValidator } from '../things.ts'

export const lastReaction = {
  latest: {
    result: reactionValidator.fields.kind,
    itemId: v.string(),
    isAtToys: v.optional(v.boolean()),
    happenedAt: v.number(),
  },
}
