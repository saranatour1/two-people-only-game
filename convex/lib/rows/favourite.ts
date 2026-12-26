import { v } from 'convex/values'
import { pickValidator, wishValidator } from '../favourite.ts'

const [mood, bored, deed] = pickValidator.fields.why.members
const deedRow = { userId: v.id('users'), name: v.string(), count: v.number() }

export const favourite = {
  evening: {
    wishesGranted: v.optional(v.number()),
    wish: v.optional(wishValidator.fields.kind),
    wishFrom: v.optional(v.number()),
    choosingEndsAt: v.optional(v.number()),
    winsInARow: v.optional(v.number()),
  },
  deedForPet: deedRow,
  lapPick: {
    userId: v.id('users'),
    loserUserId: v.optional(v.id('users')),
    happenedAt: v.number(),
    reason: v.union(mood.fields.kind, bored.fields.kind, deed.fields.kind),
    reasonUserId: v.optional(v.id('users')),
    reasonDeed: v.optional(v.string()),
    brings: v.optional(v.string()),
  },
  deedBeforeLapPick: deedRow,
  lapWins: { userId: v.id('users'), count: v.number() },
  arrival: { name: v.string() },
}
