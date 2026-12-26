import { v } from 'convex/values'
import { pileValidator } from '../tax.ts'

const user = { userId: v.id('users') }

export const tax = {
  year: {
    year: v.optional(v.number()),
    startedAt: v.optional(v.number()),
    months: v.optional(v.number()),
    isTogether: v.optional(v.boolean()),
    commuteChoice: v.optional(v.number()),
    sofaChoice: v.optional(v.number()),
    petChoice: v.optional(v.number()),
    signedByUserIds: v.optional(v.array(v.id('users'))),
    reminders: v.optional(v.number()),
    remindedAt: v.optional(v.number()),
  },
  earnings: { ...user, payBeforeTax: v.number(), pay: v.number() },
  receipt: { receiptId: v.string(), pile: pileValidator },
  return: {
    ...user,
    code: v.string(),
    year: v.number(),
    wages: v.number(),
    taxPaid: v.number(),
    taxOwed: v.number(),
    workers: v.number(),
    isTogether: v.boolean(),
    isForged: v.optional(v.boolean()),
    postedAt: v.optional(v.number()),
    answeredCount: v.optional(v.number()),
    isDecided: v.optional(v.boolean()),
    isGuessed: v.optional(v.boolean()),
  },
  claim: {
    claimId: v.string(),
    pile: pileValidator,
    text: v.string(),
    money: v.number(),
    question: v.optional(v.string()),
    isStruck: v.optional(v.boolean()),
    position: v.number(),
  },
  question: {
    question: v.string(),
    claimId: v.optional(v.string()),
    petAnswer: v.number(),
    position: v.number(),
  },
  answer: { ...user, answer: v.number() },
  news: { text: v.string(), happenedAt: v.number() },
}
