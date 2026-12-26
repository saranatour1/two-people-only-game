import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalAction } from './_generated/server'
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
