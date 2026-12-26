import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { Step } from './coordinates'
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
  if (!user) return
  if (!(await isStepMoved(ctx, userId))) {
    const step = await oldStepOf(ctx, userId)
    if (step)
      await ctx.db.insert('coordinates', asRow(userId, step.spot, step.going))
  }
  if (await isOnlineMoved(ctx, user)) return
  await moveOldOnline(ctx, user)
  const session = await sessionRow(ctx, userId)
  if (session)
    await ctx.db.patch('sessions', session._id, { online: undefined })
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
  if (!online?.endsAt) {
    await ctx.db.patch('users', userId, { online: false })
    return
  }
  await ctx.db.insert('activities', {
    householdId,
    userId,
    kind: 'online',
    ...online,
  })
  if (online.nextCheckAt <= Date.now())
    await ctx.scheduler.runAfter(0, internal.presence.checkOut, {
      userId,
      at: online.nextCheckAt,
    })
}

const isStepMoved = async (ctx: QueryCtx, userId: Id<'users'>) =>
  (await coordinatesRow(ctx, userId)) !== null ||
  (await oldStepOf(ctx, userId)) === null

async function isOnlineMoved(
  ctx: QueryCtx,
  { _id: userId, householdId, online = false }: User,
) {
  if ((await sessionRow(ctx, userId))?.online !== undefined) return false
  const row = householdId && (await onlineRow(ctx, { userId, householdId }))
  return Boolean(row) === online
}

export const isPresenceMoved = async (
  ctx: QueryCtx,
  user: User,
): Promise<boolean> =>
  (await isStepMoved(ctx, user._id)) && (await isOnlineMoved(ctx, user))

export async function endOldVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const now = Date.now()
  const session = await sessionRow(ctx, userId)
  if (session?.seenUntil && session.seenUntil > now)
    await ctx.db.patch('sessions', session._id, { seenUntil: now })
}

export async function forgetOldStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  if (!(await oldStepOf(ctx, userId))) return
  const session = await sessionRow(ctx, userId)
  if (session)
    await ctx.db.patch('sessions', session._id, {
      spot: undefined,
      going: undefined,
    })
  else await ctx.db.insert('sessions', { userId })
}

export async function forgetOldPresence(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const session = await sessionRow(ctx, userId)
  if (session) await ctx.db.delete('sessions', session._id)
  for (const { _id } of await whereaboutsRows(ctx, userId))
    await ctx.db.delete('whereabouts', _id)
}
