import { Migrations } from '@convex-dev/migrations'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import { internalQuery } from './_generated/server'
import { copySession, isSessionCopied } from './lib/sessions'
import { copyUser, isUserCopied } from './lib/users'

const migrations = new Migrations<DataModel>(components.migrations)

export const copyUsers = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: async (ctx, user) => {
    await copyUser(ctx, user)
    await copySession(ctx, user._id)
  },
})

export const run = migrations.runner([internal.migrations.copyUsers])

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
        !(await isSessionCopied(ctx, user))
      )
        notCopied.push(user._id)
    return {
      checked: page.length,
      notCopied,
      next: isDone ? null : continueCursor,
    }
  },
})
