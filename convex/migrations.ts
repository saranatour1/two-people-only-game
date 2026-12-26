import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { getManyFrom } from 'convex-helpers/server/relationships'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel, Id } from './_generated/dataModel'
import type { ActionCtx, QueryCtx } from './_generated/server'
import { internalAction, internalQuery } from './_generated/server'
import * as oldPlayers from './lib/oldPlayers'
import { narrowStep, widenStep } from './lib/coordinates'
import { payMissedMilestones } from './lib/house'
import { gatherOnline, splitOnline } from './lib/online'
import { gatherPost, gatherReport, movePost, moveReport } from './lib/posts'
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

export const linkPlayers = migrations.define({
  table: 'users',
  batchSize: 10,
  migrateOne: oldPlayers.linkAgain,
})

const residentsIn = (ctx: QueryCtx, householdId: Id<'households'>) =>
  getManyFrom(ctx.db, 'residents', 'by_householdId', householdId)

export const moveHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: async (ctx, household) => {
    await moveParts(ctx, household)
    for (const who of await residentsIn(ctx, household._id))
      await splitOnline(ctx, who)
  },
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
    for (const who of await residentsIn(ctx, household._id))
      await gatherOnline(ctx, who)
  },
})

export const moveSteps = migrations.define({
  table: 'coordinates',
  batchSize: 20,
  migrateOne: narrowStep,
})

export const gatherSteps = migrations.define({
  table: 'coordinates',
  batchSize: 20,
  migrateOne: widenStep,
})

export const movePosts = migrations.define({
  table: 'posts',
  batchSize: 10,
  migrateOne: movePost,
})

export const moveReports = migrations.define({
  table: 'reports',
  batchSize: 50,
  migrateOne: moveReport,
})

export const gatherPosts = migrations.define({
  table: 'posts',
  batchSize: 10,
  migrateOne: gatherPost,
})

export const gatherReports = migrations.define({
  table: 'reports',
  batchSize: 50,
  migrateOne: gatherReport,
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
    for (const migration of [
      internal.migrations.moveSteps,
      internal.migrations.movePosts,
      internal.migrations.moveReports,
    ])
      await runToCompletion(ctx, components.migrations, migration, {
        cursor: null,
      })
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
    return { moved }
  },
})

export const gather = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    for (const migration of [
      internal.migrations.gatherHomes,
      internal.migrations.gatherSteps,
      internal.migrations.gatherPosts,
      internal.migrations.gatherReports,
    ])
      await runToCompletion(ctx, components.migrations, migration, {
        cursor: null,
      })
    return null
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

const count = v.object({
  linked: v.number(),
  toLink: v.number(),
  homeless: v.number(),
  livesElsewhere: v.number(),
  homeIsGone: v.number(),
  homeIsFull: v.number(),
  linkedTwice: v.number(),
})
type Count = Infer<typeof count>

const nobody = (): Count => ({
  linked: 0,
  toLink: 0,
  homeless: 0,
  livesElsewhere: 0,
  homeIsGone: 0,
  homeIsFull: 0,
  linkedTwice: 0,
})

const counted = v.object({ count, next: v.nullable(v.string()) })

async function countEverybody(ctx: ActionCtx): Promise<Count> {
  const total = nobody()
  let cursor: string | null = null
  do {
    const page: Infer<typeof counted> = await ctx.runQuery(
      internal.migrations.countPage,
      { cursor },
    )
    for (const outcome of oldPlayers.OUTCOMES)
      total[outcome] += page.count[outcome]
    cursor = page.next
  } while (cursor !== null)
  return total
}

export const countPlayers = internalAction({
  args: {},
  returns: count,
  handler: async (ctx): Promise<Count> => await countEverybody(ctx),
})

export const linkEverybody = internalAction({
  args: {},
  returns: v.object({ before: count, after: count }),
  handler: async (ctx): Promise<{ before: Count; after: Count }> => {
    const before = await countEverybody(ctx)
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.linkPlayers,
      { cursor: null },
    )
    return { before, after: await countEverybody(ctx) }
  },
})

export const countPage = internalQuery({
  args: { cursor: v.nullable(v.string()) },
  returns: counted,
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db
      .query('users')
      .paginate({ numItems: 50, cursor })
    const found = nobody()
    for (const user of page) found[await oldPlayers.outcomeFor(ctx, user)]++
    return { count: found, next: isDone ? null : continueCursor }
  },
})
