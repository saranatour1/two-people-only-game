import { v } from 'convex/values'
import { causeValidator } from '../death.ts'

const user = { userId: v.id('users') }

export const death = {
  latest: {
    ...user,
    code: v.string(),
    cause: causeValidator,
    hasSurvived: v.boolean(),
    savedByUserId: v.optional(v.id('users')),
    patientUserIds: v.array(v.id('users')),
    seenByUserIds: v.array(v.id('users')),
    happenedAt: v.number(),
    endsAt: v.number(),
    isPetAway: v.boolean(),
    money: v.optional(v.number()),
  },
  emergency: {
    ...user,
    code: v.string(),
    cause: causeValidator,
    happenedAt: v.number(),
    collapsesAt: v.number(),
    endsAt: v.number(),
    helpedByUserId: v.optional(v.id('users')),
    helpArrivesAt: v.optional(v.number()),
  },
  warning: {
    ...user,
    cause: v.union(
      v.literal('salad'),
      v.literal('train'),
      v.literal('scratch'),
      v.literal('sleepless'),
    ),
    happenedAt: v.number(),
    count: v.optional(v.number()),
  },
  medicalRecord: {
    ...user,
    deathCount: v.optional(v.number()),
    nursedAt: v.optional(v.number()),
  },
  hospitalBill: { happenedAt: v.number() },
  potatoSalad: { nextAt: v.number() },
  railwayCoin: { nextAt: v.number() },
}
