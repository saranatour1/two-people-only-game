import { v } from 'convex/values'
import { tackleIdValidator, verdictValidator } from '../fishing.ts'

const user = { userId: v.id('users') }

export const fishing = {
  page: {
    ...user,
    name: v.string(),
    count: v.number(),
    lengthCm: v.number(),
    petVerdict: v.optional(verdictValidator),
  },
  inBucket: {
    name: v.string(),
    lengthCm: v.number(),
    position: v.number(),
  },
  tackle: { name: tackleIdValidator },
  taskDone: { name: v.string() },
  licence: user,
  warning: user,
  angler: {
    ...user,
    lastCastAt: v.optional(v.number()),
    wardenRound: v.optional(v.number()),
  },
}
