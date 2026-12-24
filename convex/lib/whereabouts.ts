import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { FLATS_PER_BUILDING, MAX_PLAYERS } from './catalog'

type Ctx = QueryCtx | MutationCtx
type Spot = NonNullable<Doc<'whereabouts'>['spot']>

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

/**
 * Players with where they are at this moment, for rules about somebody else than
 * the caller. Whoever moves on meanwhile does not undo the mutation: Convex would
 * run it again for every step, and a step is not worth that.
 */
export async function seenFromAfar(
  ctx: MutationCtx,
  users: Array<Doc<'users'>>,
): Promise<Array<Doc<'users'>>> {
  const spots: Array<Spot | null> = await ctx.runQuery(
    internal.presence.spots,
    { userIds: users.map(({ _id }) => _id) },
    { useStaleSnapshot: true },
  )
  return users.map((user, at) => ({ ...user, spot: spots[at] ?? undefined }))
}

/** The same, for one you only have the id of. */
export async function playerWithSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<Doc<'users'> | null> {
  const user = await ctx.db.get('users', userId)
  return user && (await seenFromAfar(ctx, [user]))[0]
}

/** The same as `seenUntilOf`, without what is left of the old ways. */
export const visitOf = visitRow

/** Notes when the server looks whether a player is still here. */
export async function noteNextLook(
  ctx: MutationCtx,
  userId: Id<'users'>,
  looksAt: number,
): Promise<void> {
  const row = await visitRow(ctx, userId)
  if (row) await ctx.db.patch('whereabouts', row._id, { looksAt })
}

/**
 * Notes that a player leaves earlier than they had said, if they are here at all.
 * True if the server has to look earlier than it was going to.
 */
export async function endVisitEarlier(
  ctx: MutationCtx,
  userId: Id<'users'>,
  seenUntil: number,
): Promise<boolean> {
  const row = await visitRow(ctx, userId)
  if (!row?.seenUntil || row.seenUntil <= Math.max(seenUntil, Date.now()))
    return false
  await ctx.db.patch('whereabouts', row._id, { seenUntil })
  return (row.looksAt ?? Infinity) > seenUntil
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

/**
 * Notes where a player is, if that is stored already, and asks for nothing else.
 * False for the first step in a flat.
 */
export async function updateStoredSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Doc<'whereabouts'>['going'],
): Promise<boolean> {
  const row = await spotRow(ctx, userId)
  if (row) await ctx.db.patch('whereabouts', row._id, { spot, going })
  return row !== null
}

/** Notes where a player is, and which way they go on from there. */
export async function storeSpot(
  ctx: MutationCtx,
  user: Known,
  spot: Spot,
  going?: Doc<'whereabouts'>['going'],
): Promise<void> {
  if (!(await updateStoredSpot(ctx, user._id, spot, going)))
    await ctx.db.insert('whereabouts', { userId: user._id, spot, going })
}

/** Copies the address of a flat to one who lives there, once it has one. */
export async function storeAddress(
  ctx: MutationCtx,
  userId: Id<'users'>,
  { building, flat }: Pick<Doc<'households'>, 'building' | 'flat'>,
): Promise<void> {
  if (building === undefined || flat === undefined) return
  for (const row of [await spotRow(ctx, userId), await visitRow(ctx, userId)])
    if (row && (row.home?.building !== building || row.home.flat !== flat))
      await ctx.db.patch('whereabouts', row._id, { home: { building, flat } })
}

/**
 * Where the people from the other flats of the caller's building are, if that is
 * one of these places. Runs again when one of them says something new there, and
 * not for what they do anywhere else or for the caller's own steps.
 */
export async function neighboursIn(
  ctx: QueryCtx,
  userId: Id<'users'>,
  places: ReadonlyArray<Spot['place']>,
) {
  const home = (await visitRow(ctx, userId))?.home
  if (!home) return []
  const { building, flat } = home
  const most = FLATS_PER_BUILDING * MAX_PLAYERS
  const found = await Promise.all(
    places.flatMap((place) => [
      ctx.db
        .query('whereabouts')
        .withIndex('by_building_and_place', (q) =>
          q
            .eq('home.building', building)
            .eq('spot.place', place)
            .lt('home.flat', flat),
        )
        .take(most),
      ctx.db
        .query('whereabouts')
        .withIndex('by_building_and_place', (q) =>
          q
            .eq('home.building', building)
            .eq('spot.place', place)
            .gt('home.flat', flat),
        )
        .take(most),
    ]),
  )
  return found.flat()
}

/**
 * Notes that a player is still here. False if they were not, or no longer: only
 * `checkOut` ends a visit, and never before its time is up. Also false until
 * their address is known.
 */
export async function extendVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
  seenUntil: number,
): Promise<boolean> {
  const row = await visitRow(ctx, userId)
  if (!row?.home || (row.seenUntil ?? 0) <= Date.now()) return false
  await ctx.db.patch('whereabouts', row._id, { seenUntil })
  return true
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
  const visit = await visitRow(ctx, userId)
  if (visit?.home)
    await ctx.db.patch('whereabouts', visit._id, { home: undefined })
  const user = await ctx.db.get('users', userId)
  if (user?.spot) await ctx.db.patch('users', userId, { spot: undefined })
}

/** For someone whose account is deleted. */
export async function forgetWhereabouts(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  for (const row of [await spotRow(ctx, userId), await visitRow(ctx, userId)])
    if (row) await ctx.db.delete('whereabouts', row._id)
}

/**
 * Notes that a player is here. Takes them as they are stored, not with their
 * spot, and says whether this was the first time since both were in one row.
 */
export async function storeVisit(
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
  if (!old && user.spot) await storeSpot(ctx, user, user.spot)
  if (user.spot || user.seenUntil !== undefined)
    await ctx.db.patch('users', user._id, {
      spot: undefined,
      seenUntil: undefined,
    })
  return { isFirst: true }
}
