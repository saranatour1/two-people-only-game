import { v } from 'convex/values'
import { binValidator, pieceValidator } from '../trash.ts'

export const trash = {
  piece: { name: pieceValidator, position: v.number() },
  mistake: {
    name: pieceValidator,
    bin: binValidator,
    position: v.number(),
  },
  sorting: {
    checkAt: v.optional(v.number()),
    rightInARow: v.optional(v.number()),
    isWarned: v.optional(v.boolean()),
  },
  freeBox: { nextAt: v.number() },
  news: { text: v.string(), happenedAt: v.number() },
}
