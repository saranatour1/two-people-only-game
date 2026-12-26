import { v } from 'convex/values'
import { paperValidator } from '../benefits.ts'

export const benefits = {
  application: {
    userId: v.id('users'),
    name: v.string(),
    state: paperValidator.fields.state,
    answerAt: v.number(),
    hasObjected: v.optional(v.boolean()),
    reason: v.optional(v.string()),
    nextAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
  },
  news: { text: v.string(), happenedAt: v.number() },
}
