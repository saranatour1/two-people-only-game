import { makeFunctionReference } from 'convex/server'
import { v } from 'convex/values'
import { internal } from '../_generated/api'
import { internalAction, internalMutation } from '../_generated/server'

const BATCH = 200

export const pack = internalAction({
  args: {},
  returns: v.object({ packed: v.number() }),
  handler: async (ctx) => {
    let packed = 0
    let cursor: string | null = null
    do {
      const batch: { packed: number; next: string | null } =
        await ctx.runMutation(internal.model.move.packBatch, { cursor })
      packed += batch.packed
      cursor = batch.next
    } while (cursor !== null)
    return { packed }
  },
})

export const packBatch = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({
    packed: v.number(),
    next: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.system
      .query('_scheduled_functions')
      .paginate({ numItems: BATCH, cursor })
    const pending = page.filter(({ state }) => state.kind === 'pending')
    for (const { _id, name, args, scheduledTime } of pending) {
      await ctx.db.insert('waiting', {
        name: name.replace('.js:', ':'),
        args: args[0] ?? {},
        at: scheduledTime,
      })
      await ctx.scheduler.cancel(_id)
    }
    return { packed: pending.length, next: isDone ? null : continueCursor }
  },
})

export const unpack = internalAction({
  args: {},
  returns: v.object({ unpacked: v.number() }),
  handler: async (ctx) => {
    let unpacked = 0
    let batch: number
    do {
      batch = await ctx.runMutation(internal.model.move.unpackBatch, {})
      unpacked += batch
    } while (batch === BATCH)
    return { unpacked }
  },
})

export const unpackBatch = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const rows = await ctx.db.query('waiting').take(BATCH)
    for (const { _id, name, args, at } of rows) {
      await ctx.scheduler.runAt(
        at,
        makeFunctionReference<'mutation'>(name),
        args,
      )
      await ctx.db.delete('waiting', _id)
    }
    return rows.length
  },
})
