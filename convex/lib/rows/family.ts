import { v } from 'convex/values'
import { askValidator, whyValidator } from '../family.ts'

const [marry, classes, part] = askValidator.members
const user = { userId: v.id('users') }
const partnerQuestion = {
  ...user,
  code: v.string(),
  question: v.union(marry.fields.kind, classes.fields.kind, part.fields.kind),
  reason: v.optional(whyValidator),
  topEarnerUserId: v.optional(v.id('users')),
}

export const family = {
  question: partnerQuestion,
  engagement: { reason: whyValidator, happenedAt: v.number() },
  vow: { ...user, happenedAt: v.number() },
  marriage: {
    reason: whyValidator,
    happenedAt: v.number(),
    topEarnerUserId: v.optional(v.id('users')),
  },
  news: {
    text: v.string(),
    happenedAt: v.number(),
    isWedding: v.optional(v.boolean()),
  },
}
