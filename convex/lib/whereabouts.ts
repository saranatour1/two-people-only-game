import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

type Ctx = QueryCtx | MutationCtx

// A player has two rows in `whereabouts`: where they are, which changes with
// their steps, and when they were last here, which changes with their check-ins.
// In one row, whoever read the one ran into every write of the other.

const spotRow = async (ctx: Ctx, userId: Id<'users'>) =>
  await ctx.db
    .query('whereabouts')
    .withIndex('by_userId_and_place', (q) =>
      // Anywhere at all, which leaves out the other row.
      q.eq('userId', userId).gt('spot.place', undefined),
    )
    .unique()

const visitRow = async (ctx: Ctx, userId: Id<'users'>) =>
  await ctx.db
    .query('whereabouts')
    .withIndex('by_userId_and_place', (q) =>
      q.eq('userId', userId).eq('spot.place', undefined),
    )
    .unique()

type Known = Pick<Doc<'users'>, '_id' | 'spot' | 'seenUntil'>

/**
 * Where someone is and which way they go, for queries. Runs again whenever they
 * say something new.
 */
export async function stepOf(ctx: Ctx, userId: Id<'users'>) {
  const row = await spotRow(ctx, userId)
  return row?.spot && { spot: row.spot, going: row.going ?? null }
}

/**
 * A player with where they are. For mutations only: a query that reads this runs
 * again with every step they take.
 */
export async function withSpot(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<Doc<'users'>> {
  const row = await spotRow(ctx, user._id)
  return row ? { ...user, spot: row.spot } : user
}

/** The same, for someone you only have the id of. */
export async function playerWithSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<Doc<'users'> | null> {
  const user = await ctx.db.get('users', userId)
  return user && (await withSpot(ctx, user))
}

/** Until when a player counts as here. Undefined if they never were. */
export async function seenUntilOf(
  ctx: MutationCtx,
  user: Known,
): Promise<number | undefined> {
  const row = await visitRow(ctx, user._id)
  // Both were in one row before, and with the player before that.
  return (
    row?.seenUntil ??
    (await spotRow(ctx, user._id))?.seenUntil ??
    user.seenUntil
  )
}

/** Notes where a player is, and which way they go on from there. */
export async function putSpot(
  ctx: MutationCtx,
  user: Known,
  spot: NonNullable<Doc<'whereabouts'>['spot']>,
  going?: Doc<'whereabouts'>['going'],
): Promise<void> {
  const row = await spotRow(ctx, user._id)
  if (row) await ctx.db.patch('whereabouts', row._id, { spot, going })
  else await ctx.db.insert('whereabouts', { userId: user._id, spot, going })
}

/** For someone who moves out: their place in the flat means nothing any more. */
export async function forgetSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await spotRow(ctx, userId)
  if (row && row.seenUntil !== undefined && !(await visitRow(ctx, userId)))
    await ctx.db.patch('whereabouts', row._id, {
      spot: undefined,
      going: undefined,
    })
  else if (row) await ctx.db.delete('whereabouts', row._id)
  const user = await ctx.db.get('users', userId)
  if (user?.spot) await ctx.db.patch('users', userId, { spot: undefined })
}

/**
 * Notes that a player is here. Takes them as they are stored, not with their
 * spot, and says whether this was the first time since both were in one row.
 */
export async function putVisit(
  ctx: MutationCtx,
  user: Known,
  seenUntil: number,
): Promise<{ isFirst: boolean }> {
  const row = await visitRow(ctx, user._id)
  if (row) {
    await ctx.db.patch('whereabouts', row._id, { seenUntil })
    return { isFirst: false }
  }
  await ctx.db.insert('whereabouts', { userId: user._id, seenUntil })
  // What is left of the old ways would only get older.
  const old = await spotRow(ctx, user._id)
  if (old?.seenUntil !== undefined)
    await ctx.db.patch('whereabouts', old._id, { seenUntil: undefined })
  if (!old && user.spot) await putSpot(ctx, user, user.spot)
  if (user.spot || user.seenUntil !== undefined)
    await ctx.db.patch('users', user._id, {
      spot: undefined,
      seenUntil: undefined,
    })
  return { isFirst: true }
}
