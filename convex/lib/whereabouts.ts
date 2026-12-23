import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

/** Null for someone who has not played since there was a table for this. */
export const whereaboutsOf = async (
  ctx: QueryCtx | MutationCtx,
  userId: Id<'users'>,
) =>
  await ctx.db
    .query('whereabouts')
    .withIndex('by_userId_and_place', (q) => q.eq('userId', userId))
    .unique()

/**
 * A player with where they are and when they were last here. For mutations only:
 * a query that reads this runs again with every step they take.
 */
export async function withWhereabouts(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<Doc<'users'>> {
  const row = await whereaboutsOf(ctx, user._id)
  return row ? { ...user, spot: row.spot, seenUntil: row.seenUntil } : user
}

/** The same, for someone you only have the id of. */
export async function playerWithWhereabouts(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<Doc<'users'> | null> {
  const user = await ctx.db.get('users', userId)
  return user && (await withWhereabouts(ctx, user))
}

/** Changes a player's row in `whereabouts`, or starts one. */
export async function patchWhereabouts(
  ctx: MutationCtx,
  user: Pick<Doc<'users'>, '_id' | 'spot' | 'seenUntil'>,
  change: Partial<Pick<Doc<'whereabouts'>, 'spot' | 'seenUntil'>>,
): Promise<void> {
  const row = await whereaboutsOf(ctx, user._id)
  if (row) return await ctx.db.patch('whereabouts', row._id, change)
  await ctx.db.insert('whereabouts', {
    userId: user._id,
    spot: user.spot,
    seenUntil: user.seenUntil,
    ...change,
  })
  // It was all kept with the player before. What stays there gets old.
  if (user.spot || user.seenUntil !== undefined)
    await ctx.db.patch('users', user._id, {
      spot: undefined,
      seenUntil: undefined,
    })
}
