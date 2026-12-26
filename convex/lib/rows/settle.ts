import { v } from 'convex/values'
import { jobValidator, wayValidator } from '../settle.ts'

const user = { userId: v.id('users') }
const game = { chore: jobValidator, way: wayValidator, happenedAt: v.number() }

export const settle = {
  round: {
    ...user,
    code: v.string(),
    ...game,
    isOver: v.boolean(),
    isAgain: v.optional(v.boolean()),
    landed: v.optional(v.string()),
    loserUserId: v.optional(v.id('users')),
  },
  pick: { ...user, pick: v.string(), isOver: v.boolean() },
  debt: { ...user, ...game, position: v.number() },
}
