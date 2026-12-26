import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { Spot, Step } from './coordinates'
import { asRow, coordinatesRow } from './coordinates'
import { onlineRow } from './online'

type User = Doc<'users'>

const sessionRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'sessions', 'by_userId_and_place', userId, 'userId')

const whereaboutsRows = (ctx: QueryCtx, userId: Id<'users'>) =>
  getManyFrom(ctx.db, 'whereabouts', 'by_userId_and_place', userId, 'userId')

async function oldPresence(ctx: QueryCtx, user: User) {
  const session = await sessionRow(ctx, user._id)
  if (session) return session
  const rows = await whereaboutsRows(ctx, user._id)
  const place = rows.find(({ spot }) => spot)
  const visit = rows.find(({ spot }) => !spot)
  return {
    spot: place?.spot ?? user.spot,
    going: place?.going,
    seenUntil: visit?.seenUntil ?? place?.seenUntil ?? user.seenUntil,
    looksAt: visit?.looksAt,
  }
}

export async function oldStepOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Step | null> {
  const user = await ctx.db.get('users', userId)
  if (!user) return null
  const { spot, going = null } = await oldPresence(ctx, user)
  return spot ? { spot, going } : null
}

export async function oldStepAt(
  ctx: QueryCtx,
  userId: Id<'users'>,
  place: Spot['place'],
): Promise<Step | null> {
  const row = await ctx.db
    .query('sessions')
    .withIndex('by_userId_and_place', (q) =>
      q.eq('userId', userId).eq('spot.place', place),
    )
    .unique()
  return row?.spot ? { spot: row.spot, going: row.going ?? null } : null
}

export async function oldOnlineOf(ctx: QueryCtx, userId: Id<'users'>) {
  const user = await ctx.db.get('users', userId)
  if (!user?.online) return null
  const { seenUntil = 0, looksAt = 0 } = await oldPresence(ctx, user)
  return { endsAt: seenUntil, nextCheckAt: looksAt }
}

export async function moveOldPresence(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const user = await ctx.db.get('users', userId)
  if (!user || (await isPresenceMoved(ctx, user))) return
  const session = await sessionRow(ctx, userId)
  const { spot, going } = await oldPresence(ctx, user)
  const coordinates = await coordinatesRow(ctx, userId)
  if (coordinates && session?.spot)
    await ctx.db.replace(
      'coordinates',
      coordinates._id,
      asRow(userId, session.spot, session.going),
    )
  else if (!coordinates && spot)
    await ctx.db.insert('coordinates', asRow(userId, spot, going))
  await moveOldOnline(ctx, user)
  if (session) await ctx.db.delete('sessions', session._id)
  for (const { _id } of await whereaboutsRows(ctx, userId))
    await ctx.db.delete('whereabouts', _id)
  await ctx.db.patch('users', userId, { spot: undefined, seenUntil: undefined })
}

async function moveOldOnline(ctx: MutationCtx, { _id: userId, ...user }: User) {
  const resident = await getOneFrom(ctx.db, 'residents', 'by_userId', userId)
  const householdId = resident?.householdId ?? user.householdId
  if (!householdId) {
    await ctx.db.patch('users', userId, { online: false })
    return
  }
  const row = await onlineRow(ctx, { userId, householdId })
  const online = await oldOnlineOf(ctx, userId)
  if (row) await ctx.db.delete('activities', row._id)
  if (!online?.endsAt) await ctx.db.patch('users', userId, { online: false })
  else
    await ctx.db.insert('activities', {
      householdId,
      userId,
      kind: 'online',
      ...online,
    })
}

export async function isPresenceMoved(
  ctx: QueryCtx,
  { _id: userId, householdId, spot, seenUntil, online = false }: User,
): Promise<boolean> {
  const row = householdId && (await onlineRow(ctx, { userId, householdId }))
  return (
    Boolean(row) === online &&
    !spot &&
    seenUntil === undefined &&
    !(await sessionRow(ctx, userId)) &&
    (await whereaboutsRows(ctx, userId)).length === 0
  )
}
