import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel, Doc } from './_generated/dataModel'
import { internalAction, internalQuery } from './_generated/server'
import { payMissedMilestones } from './lib/house'
import { withParts } from './lib/parts/store'
import { openRoom } from './lib/rooms'

const migrations = new Migrations<DataModel>(components.migrations)
const MOST_COUNTED = 5_000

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

const isOld = ({ building, flat, lit }: Doc<'households'>) =>
  building !== undefined || flat !== undefined || lit !== undefined

export const moveAddress = migrations.define({
  table: 'households',
  batchSize: 20,
  migrateOne: async (ctx, home) => {
    const room = await openRoom({ ...ctx, db: withParts(ctx.db).db }, home._id)
    if (!isOld(home)) return
    if (room?.building !== home.building || room?.flat !== home.flat)
      throw new Error(`The room of ${home._id} has another address.`)
    return { building: undefined, flat: undefined, lit: undefined }
  },
})

export const oldAddresses = internalQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) =>
    (await ctx.db.query('households').take(MOST_COUNTED)).filter(isOld).length,
})

export const moveAddresses = internalAction({
  args: {},
  returns: v.object({ before: v.number(), after: v.number() }),
  handler: async (ctx): Promise<{ before: number; after: number }> => {
    const before = await ctx.runQuery(internal.migrations.oldAddresses)
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveAddress,
      { cursor: null },
    )
    const after = await ctx.runQuery(internal.migrations.oldAddresses)
    return { before, after }
  },
})
