import { v } from 'convex/values'
import { newsValidator } from '../obsessions.ts'

const user = { userId: v.id('users') }

export const obsessions = {
  current: {
    ...user,
    name: v.string(),
    startedAt: v.number(),
    fedAt: v.number(),
    stockedAt: v.number(),
    swapItemId: v.optional(v.string()),
  },
  collectedPiece: { ...user, itemId: v.string(), count: v.number() },
  pieceForSale: {
    ...user,
    code: v.string(),
    itemId: v.string(),
    money: v.number(),
    isHaggled: v.boolean(),
    endsAt: v.optional(v.number()),
    position: v.number(),
  },
  pieceOnPavement: {
    code: v.string(),
    itemId: v.string(),
    place: v.string(),
  },
  nextPieceOnPavement: { nextAt: v.number() },
  news: {
    ...user,
    name: newsValidator.fields.kind,
    happenedAt: v.number(),
    itemId: v.optional(v.string()),
    text: v.optional(v.string()),
    ownerUserId: v.optional(v.id('users')),
  },
}
