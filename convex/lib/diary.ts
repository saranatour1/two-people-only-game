import type { Doc, Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'

type Writer = Pick<Doc<'events'>, 'userId' | 'by'>

export const writerOf = ({ userId, by }: Writer): Id<'users'> | undefined =>
  userId ?? by

export const movedLine = (line: Writer): Writer | undefined =>
  line.by && { userId: writerOf(line), by: undefined }

export const anyLineOf = async (ctx: QueryCtx, userId: Id<'users'>) =>
  (await ctx.db
    .query('events')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .first()) ??
  (await ctx.db
    .query('events')
    .withIndex('by_by', (q) => q.eq('by', userId))
    .first())
