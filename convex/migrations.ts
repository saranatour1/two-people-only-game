import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalAction, internalQuery } from './_generated/server'
import * as oldPlayers from './lib/oldPlayers'
import { gatherParts, isWhollyMoved, moveParts } from './lib/parts/store'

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

export const gatherHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: gatherParts,
})

export const run = migrations.runner()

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
    const { moved, left } = await ctx.runQuery(internal.migrations.check, {})
    if (left > 0) throw new Error(`${left} of ${moved + left} homes not moved.`)
    return { moved }
  },
})

export const check = internalQuery({
  args: {},
  returns: v.object({ moved: v.number(), left: v.number() }),
  handler: async (ctx) => {
    const found = { moved: 0, left: 0 }
    for await (const household of ctx.db.query('households'))
      found[isWhollyMoved(household) ? 'moved' : 'left']++
    return found
  },
})
