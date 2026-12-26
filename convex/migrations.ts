import { Migrations, runToCompletion } from '@convex-dev/migrations'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel, Doc } from './_generated/dataModel'
import type { ActionCtx, QueryCtx } from './_generated/server'
import { internalAction, internalQuery } from './_generated/server'
import { payMissedMilestones } from './lib/house'
import { wasSwapped } from './lib/names'
import { withParts } from './lib/parts/store'

const migrations = new Migrations<DataModel>(components.migrations)
const MOST_ROWS = 15_000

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

const isTwice = (name: string) =>
  name.startsWith('visits.toNeighbours') || name.startsWith('mat.')

export const deleteTwiceActivities = migrations.define({
  table: 'activities',
  migrateOne: async (ctx, { _id, kind }) => {
    if (isTwice(kind)) await ctx.db.delete('activities', _id)
  },
})

export const deleteTwiceLevels = migrations.define({
  table: 'levels',
  migrateOne: async (ctx, { _id, name }) => {
    if (isTwice(name)) await ctx.db.delete('levels', _id)
  },
})

export const countTwice = internalQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const activities = await ctx.db.query('activities').take(MOST_ROWS)
    const levels = await ctx.db.query('levels').take(MOST_ROWS)
    return [
      ...activities.map(({ kind }) => kind),
      ...levels.map(({ name }) => name),
    ].filter(isTwice).length
  },
})

export const deleteNeighbourCopies = internalAction({
  args: {},
  returns: v.object({ before: v.number(), after: v.number() }),
  handler: async (ctx): Promise<{ before: number; after: number }> => {
    const before = await ctx.runQuery(internal.migrations.countTwice)
    for (const step of [
      internal.migrations.deleteTwiceActivities,
      internal.migrations.deleteTwiceLevels,
    ])
      await runToCompletion(ctx, components.migrations, step, { cursor: null })
    const after = await ctx.runQuery(internal.migrations.countTwice)
    return { before, after }
  },
})
