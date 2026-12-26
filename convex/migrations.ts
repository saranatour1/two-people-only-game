import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalAction, internalQuery } from './_generated/server'
import { movedLine } from './lib/diary'
import { payMissedMilestones } from './lib/house'
import { withParts } from './lib/parts/store'

const migrations = new Migrations<DataModel>(components.migrations)

export const payMilestones = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: async (ctx, { _id }) =>
    await payMissedMilestones({ ...ctx, db: withParts(ctx.db).db }, _id),
})

export const payMissed = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.payMilestones,
      { cursor: null },
    )
    return null
  },
})

export const nameWriters = migrations.define({
  table: 'events',
  batchSize: 200,
  migrateOne: (_, line) => movedLine(line),
})

const MOST_COUNTED = 5_000

export const oldLines = internalQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) =>
    (
      await ctx.db
        .query('events')
        .withIndex('by_by', (q) => q.gt('by', undefined))
        .take(MOST_COUNTED)
    ).length,
})

export const moveDiary = internalAction({
  args: {},
  returns: v.object({ before: v.number(), after: v.number() }),
  handler: async (ctx): Promise<{ before: number; after: number }> => {
    const before = await ctx.runQuery(internal.migrations.oldLines)
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.nameWriters,
      { cursor: null },
    )
    const after = await ctx.runQuery(internal.migrations.oldLines)
    return { before, after }
  },
})
