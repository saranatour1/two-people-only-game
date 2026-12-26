import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalAction, internalQuery } from './_generated/server'
import { gatheredLine, movedLine } from './lib/diary'
import { gatherReporter, gatherWriter, reporterOf, writerOf } from './lib/forum'
import * as oldPlayers from './lib/oldPlayers'
import { fillOldResidents } from './lib/household'
import { payMissedMilestones } from './lib/house'
import {
  gatherParts,
  isWhollyMoved,
  moveParts,
  withParts,
} from './lib/parts/store'

const migrations = new Migrations<DataModel>(components.migrations)

export const fillOldFields = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: oldPlayers.fillOldFields,
})

export const moveHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: moveParts,
})

export const payMilestones = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: async (ctx, { _id }) =>
    await payMissedMilestones({ ...ctx, db: withParts(ctx.db).db }, _id),
})

export const gatherHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: async (ctx, household) => {
    await gatherParts(ctx, household)
    await fillOldResidents(ctx, household._id)
  },
})

export const moveEvents = migrations.define({
  table: 'events',
  batchSize: 200,
  parallelize: true,
  migrateOne: (_, line) => movedLine(line),
})

export const gatherEvents = migrations.define({
  table: 'events',
  batchSize: 200,
  parallelize: true,
  migrateOne: (_, line) => gatheredLine(line),
})

export const moveWriters = migrations.define({
  table: 'posts',
  batchSize: 50,
  migrateOne: (_, row) => (row.author ? writerOf(row) : undefined),
})

export const gatherWriters = migrations.define({
  table: 'posts',
  batchSize: 50,
  migrateOne: (_, row) => gatherWriter(row),
})

export const moveReporters = migrations.define({
  table: 'reports',
  batchSize: 50,
  migrateOne: (_, row) => (row.by ? reporterOf(row) : undefined),
})

export const gatherReporters = migrations.define({
  table: 'reports',
  batchSize: 50,
  migrateOne: (_, row) => gatherReporter(row),
})

export const run = migrations.runner()

const checked = v.object({
  moved: v.number(),
  left: v.number(),
  next: v.union(v.string(), v.null()),
})

export const move = internalAction({
  args: {},
  returns: v.object({ moved: v.number() }),
  handler: async (ctx): Promise<{ moved: number }> => {
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveHomes,
      { cursor: null },
    )
    let moved = 0
    let cursor: string | null = null
    do {
      const page: Infer<typeof checked> = await ctx.runQuery(
        internal.migrations.check,
        { cursor },
      )
      if (page.left > 0) throw new Error(`${page.left} homes not moved.`)
      moved += page.moved
      cursor = page.next
    } while (cursor !== null)
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.payMilestones,
      { cursor: null },
    )
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveEvents,
    )
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveWriters,
    )
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveReporters,
    )
    return { moved }
  },
})

export const check = internalQuery({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: checked,
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db
      .query('households')
      .paginate({ numItems: 50, cursor })
    const moved = page.filter(isWhollyMoved).length
    return {
      moved,
      left: page.length - moved,
      next: isDone ? null : continueCursor,
    }
  },
})
