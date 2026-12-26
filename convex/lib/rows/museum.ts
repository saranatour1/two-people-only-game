import { v } from 'convex/values'
import { toyValidator } from '../museum.ts'

const user = { userId: v.id('users') }

export const museum = {
  card: {
    endsAt: v.optional(v.number()),
    isFree: v.optional(v.boolean()),
  },
  toy: { name: toyValidator, startedAt: v.number() },
  chalkboard: { ...user, text: v.string() },
  boardGame: {
    code: v.string(),
    nextPlayer: v.number(),
    rolled: v.optional(v.number()),
    count: v.number(),
    winner: v.optional(v.number()),
  },
  boardGamePlayer: {
    position: v.number(),
    userId: v.optional(v.id('users')),
    isFrauEbel: v.boolean(),
    pieces: v.optional(v.array(v.number())),
  },
  lastBoardGameMove: {
    player: v.number(),
    rolled: v.number(),
    piece: v.optional(v.number()),
    movedFrom: v.optional(v.number()),
    movedTo: v.optional(v.number()),
    kickedPiece: v.optional(v.number()),
    kickedFrom: v.optional(v.number()),
  },
  boardGameWins: { ...user, count: v.number() },
}
