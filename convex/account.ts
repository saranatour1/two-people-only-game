import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { forgetAuthor } from './forum'
import { requireUser } from './lib/access'
import { forgetName, withoutName } from './lib/account'
import { internalMutation, mutation } from './lib/functions'
import { moveOut } from './lib/residents'
import { forgetWhereabouts } from './lib/whereabouts'

const BATCH = 200

/**
 * Deletes the caller's account for good. A partner keeps the flat, as when
 * somebody moves out. The username and every session are gone at once. What
 * others can still read about them follows in `forget`.
 */
export const remove = mutation({
  args: { password: v.string() },
  // Not thrown, or a wrong password would not count as an attempt.
  returns: v.union(
    v.object({ status: v.literal('deleted') }),
    v.object({ status: v.literal('wrong') }),
    v.object({ status: v.literal('wait'), forMs: v.number() }),
  ),
  handler: async (ctx, { password }) => {
    const user = await requireUser(ctx)
    const verified = await ctx.runMutation(
      components.authPassword.public.verifyPassword,
      { userId: user._id, password },
    )
    if (!verified.success)
      return verified.userError.error === 'RATE_LIMITED'
        ? { status: 'wait' as const, forMs: verified.userError.retryAfterMs }
        : { status: 'wrong' as const }

    const household =
      user.householdId && (await ctx.db.get('households', user.householdId))
    if (household) await moveOut(ctx, user, household)
    await forgetWhereabouts(ctx, user._id)
    await forgetSignIn(ctx, user._id)
    // The name stays until `forget` has taken it out of the diaries.
    await ctx.db.replace('users', user._id, { name: user.name })
    await ctx.scheduler.runAfter(0, internal.account.forget, {
      userId: user._id,
    })
    return { status: 'deleted' as const }
  },
})

async function forgetSignIn(ctx: MutationCtx, userId: Id<'users'>) {
  await ctx.runMutation(components.authUsername.public.deleteUsername, {
    userId,
  })
  // Convex Auth 2.1 cannot delete a password. This writes one that nobody knows
  // over it, and without a username nobody could sign in with it either.
  const replaced = await ctx.runMutation(
    components.authPassword.public._internal_dangerous_setPassword,
    { userId, password: crypto.randomUUID(), minimumLength: 10 },
  )
  if (!replaced.success) throw new Error('The old password is still there.')
  const sessions = await ctx.runQuery(components.auth.public.listSessions, {
    userId,
  })
  await ctx.runMutation(components.auth.public.revokeSessions, {
    sessionIds: sessions.map(({ sessionId }) => sessionId),
  })
}

/**
 * Takes somebody who is gone out of what others can still read, bit by bit:
 * the flats they lived in with their diaries, then the forum. Their row goes
 * last, because it is what says which name to look for.
 */
export const forget = internalMutation({
  args: {
    userId: v.id('users'),
    /** The diary it is in the middle of. */
    diary: v.optional(
      v.object({ householdId: v.id('households'), cursor: v.string() }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, { userId, diary }) => {
    const user = await ctx.db.get('users', userId)
    if (!user) return null
    // Whoever lived in a flat did something there, if only moving out.
    const householdId =
      diary?.householdId ??
      (
        await ctx.db
          .query('events')
          .withIndex('by_by', (q) => q.eq('by', userId))
          .first()
      )?.householdId
    if (householdId) {
      const cursor = await forgetInDiary(ctx, user, {
        householdId,
        cursor: diary?.cursor ?? null,
      })
      await ctx.scheduler.runAfter(0, internal.account.forget, {
        userId,
        diary: cursor === null ? undefined : { householdId, cursor },
      })
      return null
    }
    if (await forgetAuthor(ctx, userId))
      await ctx.scheduler.runAfter(0, internal.account.forget, { userId })
    else await ctx.db.delete('users', userId)
    return null
  },
})

/** Returns where to go on, or null at the end of the diary. */
async function forgetInDiary(
  ctx: MutationCtx,
  { _id: userId, name }: Doc<'users'>,
  {
    householdId,
    cursor,
  }: { householdId: Id<'households'>; cursor: string | null },
): Promise<string | null> {
  const household = await ctx.db.get('households', householdId)
  // Where the pet has the same name, a line cannot say which of them it means.
  const gone = name === household?.petName ? undefined : name
  if (household && cursor === null)
    await forgetInFlat(ctx, household, userId, gone)
  const { page, isDone, continueCursor } = await ctx.db
    .query('events')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .paginate({ numItems: BATCH, cursor })
  for (const { _id, text, by } of page) {
    const after = gone ? withoutName(text, gone) : text
    if (after !== text || by === userId)
      await ctx.db.patch('events', _id, {
        text: after,
        by: by === userId ? undefined : by,
      })
  }
  return isDone ? null : continueCursor
}

async function forgetInFlat(
  ctx: MutationCtx,
  { _id, _creationTime, ...stored }: Doc<'households'>,
  userId: Id<'users'>,
  name: string | undefined,
) {
  const { museum } = stored
  const flat =
    museum?.chalk?.by === userId
      ? { ...stored, museum: { ...museum, chalk: undefined } }
      : stored
  const after = name ? forgetName(flat, name) : flat
  if (after !== stored) await ctx.db.replace('households', _id, after)
}
