import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel, Doc } from './_generated/dataModel'
import type { ActionCtx, QueryCtx } from './_generated/server'
import { internalAction, internalQuery } from './_generated/server'
import { movedLine } from './lib/diary'
import { payMissedMilestones } from './lib/house'
import { wasSwapped } from './lib/names'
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

async function lostUsername(
  ctx: QueryCtx,
  { _id: userId, name }: Doc<'users'>,
): Promise<string | null> {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId },
  )
  return username !== null && wasSwapped(name, username) ? username : null
}

export const giveUsernamesBack = migrations.define({
  table: 'users',
  batchSize: 50,
  migrateOne: async (ctx, user) => {
    const name = await lostUsername(ctx, user)
    return name === null ? undefined : { name }
  },
})

const swapped = v.object({ players: v.number(), withEmail: v.number() })
type Swapped = Infer<typeof swapped>

export const swappedOnPage = internalQuery({
  args: { cursor: v.nullable(v.string()) },
  returns: v.object({ ...swapped.fields, next: v.nullable(v.string()) }),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db
      .query('users')
      .paginate({ numItems: 50, cursor })
    const names = await Promise.all(page.map((user) => lostUsername(ctx, user)))
    const lost = names.filter((name) => name !== null)
    return {
      players: lost.length,
      withEmail: lost.filter((name) => /\S@\S+\.\S/.test(name)).length,
      next: isDone ? null : continueCursor,
    }
  },
})

async function countSwapped(ctx: ActionCtx): Promise<Swapped> {
  const total = { players: 0, withEmail: 0 }
  let cursor: string | null = null
  do {
    const page: Swapped & { next: string | null } = await ctx.runQuery(
      internal.migrations.swappedOnPage,
      { cursor },
    )
    total.players += page.players
    total.withEmail += page.withEmail
    cursor = page.next
  } while (cursor !== null)
  return total
}

export const countSwappedNames = internalAction({
  args: {},
  returns: swapped,
  handler: countSwapped,
})

export const restoreUsernames = internalAction({
  args: {},
  returns: v.object({ before: swapped, after: swapped }),
  handler: async (ctx): Promise<{ before: Swapped; after: Swapped }> => {
    const before = await countSwapped(ctx)
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.giveUsernamesBack,
      { cursor: null },
    )
    return { before, after: await countSwapped(ctx) }
  },
})
