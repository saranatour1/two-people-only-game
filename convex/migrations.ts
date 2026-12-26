import { Migrations, runToCompletion } from '@convex-dev/migrations'
import type { FunctionReturnType } from 'convex/server'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalAction, internalQuery } from './_generated/server'
import { isPresenceMoved, moveOldPresence } from './lib/oldPresence'
import { copyUser, isUserCopied } from './lib/users'

const migrations = new Migrations<DataModel>(components.migrations)

export const copyUsers = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: copyUser,
})

export const movePresence = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: async (ctx, { _id }) => await moveOldPresence(ctx, _id),
})

const inOrder = [
  internal.migrations.copyUsers,
  internal.migrations.movePresence,
]

export const run = migrations.runner(inOrder)

export const confirm = internalAction({
  args: {},
  returns: v.object({ moved: v.number() }),
  handler: async (ctx) => {
    for (const migration of inOrder)
      await runToCompletion(ctx, components.migrations, migration)
    let moved = 0
    let missing = 0
    let cursor: string | null = null
    do {
      const page: FunctionReturnType<typeof internal.migrations.check> =
        await ctx.runQuery(internal.migrations.check, {
          cursor: cursor ?? undefined,
        })
      moved += page.checked - page.notCopied.length
      missing += page.notCopied.length
      cursor = page.next
    } while (cursor)
    if (missing > 0)
      throw new Error(`${missing} of ${moved + missing} players not moved.`)
    return { moved }
  },
})

export const check = internalQuery({
  args: { cursor: v.optional(v.string()) },
  returns: v.object({
    checked: v.number(),
    notCopied: v.array(v.id('users')),
    next: v.nullable(v.string()),
  }),
  handler: async (ctx, { cursor = null }) => {
    const { page, isDone, continueCursor } = await ctx.db
      .query('users')
      .paginate({ numItems: 200, cursor })
    const notCopied = []
    for (const user of page)
      if (
        !(await isUserCopied(ctx, user)) ||
        !(await isPresenceMoved(ctx, user))
      )
        notCopied.push(user._id)
    return {
      checked: page.length,
      notCopied,
      next: isDone ? null : continueCursor,
    }
  },
})
