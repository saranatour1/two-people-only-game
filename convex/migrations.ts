import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { makeFunctionReference } from 'convex/server'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import type { ActionCtx, MutationCtx } from './_generated/server'
import {
  internalAction,
  internalMutation,
  internalQuery,
} from './_generated/server'
import * as oldCopies from './lib/oldCopies'
import * as oldPlayers from './lib/oldPlayers'
import { payMissedMilestones } from './lib/house'
import { fillOldResidents as residentsBefore } from './lib/household'
import { movePost, moveReport } from './lib/posts'
import { isWhollyMoved, moveParts, withParts } from './lib/parts/store'

const migrations = new Migrations<DataModel>(components.migrations)

const withHomes = (ctx: MutationCtx): MutationCtx => ({
  ...ctx,
  db: withParts(ctx.db).db,
})

export const fillOldFields = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: oldPlayers.fillOldFields,
})

export const linkPlayers = migrations.define({
  table: 'users',
  batchSize: 10,
  migrateOne: async (ctx, user) =>
    await oldPlayers.linkAgain(withHomes(ctx), user),
})

export const moveHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: moveParts,
})

export const fillOldResidents = migrations.define({
  table: 'households',
  batchSize: 20,
  migrateOne: (ctx, { _id }) => residentsBefore(ctx, _id),
})

export const payMilestones = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: async (ctx, { _id }) =>
    await payMissedMilestones(withHomes(ctx), _id),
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

export const saveUsers = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: oldCopies.saveUser,
})

export const clearUsers = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: oldCopies.clearUser,
})

export const clearHomes = migrations.define({
  table: 'households',
  batchSize: 5,
  migrateOne: oldCopies.clearHome,
})

export const clearRooms = migrations.define({
  table: 'rooms',
  batchSize: 50,
  migrateOne: oldCopies.clearRoom,
})

export const clearSessions = migrations.define({
  table: 'sessions',
  batchSize: 50,
  migrateOne: async (ctx, { _id }) => await ctx.db.delete('sessions', _id),
})

export const clearWhereabouts = migrations.define({
  table: 'whereabouts',
  batchSize: 50,
  migrateOne: async (ctx, { _id }) => await ctx.db.delete('whereabouts', _id),
})

export const run = migrations.runner()

const OLD_IN = [
  'users',
  'households',
  'rooms',
  'sessions',
  'whereabouts',
  'posts',
  'reports',
  'jobs',
  'waiting',
] as const
const MOVED_FROM = ['users', 'households', 'posts', 'reports'] as const
const oldIn = v.union(...OLD_IN.map((name) => v.literal(name)))
const found = v.object({ old: v.number(), onlyThere: v.number() })
type Found = Infer<typeof found>
const foundEverywhere = v.record(v.string(), found)

const checked = v.object({
  moved: v.number(),
  left: v.number(),
  next: v.union(v.string(), v.null()),
})

export const move = internalAction({
  args: {},
  returns: v.object({ moved: v.number(), old: foundEverywhere }),
  handler: async (
    ctx,
  ): Promise<{ moved: number; old: Record<string, Found> }> => {
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.moveHomes,
      { cursor: null },
    )
    for (const migration of [
      internal.migrations.movePosts,
      internal.migrations.moveReports,
      internal.migrations.saveUsers,
    ])
      await runToCompletion(ctx, components.migrations, migration, {
        cursor: null,
      })
    let cursor: string | null = null
    do {
      const next: string | null = await ctx.runMutation(
        internal.migrations.renameJobs,
        { cursor },
      )
      cursor = next
    } while (cursor !== null)
    let moved = 0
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
    return { moved, old: await countEverythingOld(ctx) }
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

const ROOT = ['auth', 'crons', 'migrations']
const isOldName = (name: string) =>
  !name.includes('/') && !ROOT.includes(name.split(/[.:]/)[0])

export const renameJobs = internalMutation({
  args: { cursor: v.nullable(v.string()) },
  returns: v.nullable(v.string()),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.system
      .query('_scheduled_functions')
      .paginate({ numItems: 50, cursor })
    for (const { _id, name, args, scheduledTime, state } of page)
      if (state.kind === 'pending' && isOldName(name)) {
        await ctx.scheduler.cancel(_id)
        await ctx.scheduler.runAt(
          scheduledTime,
          makeFunctionReference<'mutation'>(
            `model/${name.replace('.js:', ':')}`,
          ),
          args[0],
        )
      }
    return isDone ? null : continueCursor
  },
})

export const countOldPage = internalQuery({
  args: { place: oldIn, cursor: v.nullable(v.string()) },
  returns: v.object({ found, next: v.nullable(v.string()) }),
  handler: async (ctx, { place, cursor }) => {
    const options = { numItems: 50, cursor }
    const answer = (
      { isDone, continueCursor }: { isDone: boolean; continueCursor: string },
      rows: ReadonlyArray<oldCopies.Found>,
    ) => ({
      found: {
        old: rows.filter(({ isOld }) => isOld).length,
        onlyThere: rows.filter(({ isOnlyThere }) => isOnlyThere).length,
      },
      next: isDone ? null : continueCursor,
    })
    const both = (isOld: boolean) => ({ isOld, isOnlyThere: isOld })
    if (place === 'jobs') {
      const jobs = await ctx.db.system
        .query('_scheduled_functions')
        .paginate(options)
      return answer(
        jobs,
        jobs.page.map(({ name, state }) =>
          both(state.kind === 'pending' && isOldName(name)),
        ),
      )
    }
    if (place === 'users') {
      const users = await ctx.db.query('users').paginate(options)
      return answer(
        users,
        await Promise.all(
          users.page.map((user) => oldCopies.oldInUser(ctx, user)),
        ),
      )
    }
    if (place === 'households') {
      const homes = await ctx.db.query('households').paginate(options)
      return answer(homes, homes.page.map(oldCopies.oldInHome))
    }
    const rows = await ctx.db.query(place).paginate(options)
    return answer(
      rows,
      rows.page.map((row) => {
        if (place === 'posts') return both('type' in row)
        if (place === 'reports') return both('by' in row)
        if (place === 'waiting') return both(true)
        const isOld = place !== 'rooms' || 'players' in row
        return { isOld, isOnlyThere: false }
      }),
    )
  },
})

async function countEverythingOld(
  ctx: ActionCtx,
): Promise<Record<string, Found>> {
  const total: Record<string, Found> = {}
  for (const place of OLD_IN) {
    total[place] = { old: 0, onlyThere: 0 }
    let cursor: string | null = null
    do {
      const page: { found: Found; next: string | null } = await ctx.runQuery(
        internal.migrations.countOldPage,
        { place, cursor },
      )
      total[place].old += page.found.old
      total[place].onlyThere += page.found.onlyThere
      cursor = page.next
    } while (cursor !== null)
  }
  return total
}

export const deleteOld = internalAction({
  args: {},
  returns: v.object({ before: foundEverywhere, after: foundEverywhere }),
  handler: async (
    ctx,
  ): Promise<{
    before: Record<string, Found>
    after: Record<string, Found>
  }> => {
    const before = await countEverythingOld(ctx)
    for (const place of MOVED_FROM)
      if (before[place].onlyThere > 0)
        throw new Error(
          `Something is only in the old ${place}. Run linkEverybody and move.`,
        )
    for (const migration of [
      internal.migrations.clearUsers,
      internal.migrations.clearHomes,
      internal.migrations.clearRooms,
      internal.migrations.clearSessions,
      internal.migrations.clearWhereabouts,
    ])
      await runToCompletion(ctx, components.migrations, migration, {
        cursor: null,
      })
    return { before, after: await countEverythingOld(ctx) }
  },
})
