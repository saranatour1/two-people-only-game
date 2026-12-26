import { v } from 'convex/values'
import { toolValidator } from '../bath.ts'
import { placeValidator } from '../care.ts'

const user = { userId: v.id('users') }

export const bath = {
  wash: {
    ...user,
    endsAt: v.number(),
    wet: v.number(),
    foam: v.number(),
    fear: v.number(),
    measuredAt: v.number(),
    isSoaped: v.boolean(),
    isOut: v.boolean(),
    escapes: v.number(),
  },
  panic: { happenedAt: v.number(), seed: v.number() },
  hand: {
    ...user,
    tool: toolValidator,
    bodyPart: placeValidator,
    happenedAt: v.number(),
  },
  bump: user,
  scratch: { ...user, happenedAt: v.number() },
  coat: {
    waterFear: v.optional(v.number()),
    cleanAt: v.optional(v.number()),
    wet: v.optional(v.number()),
    measuredAt: v.optional(v.number()),
  },
}
