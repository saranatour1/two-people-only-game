import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { coordinatesRow } from './coordinates'
import {
  homeIdOf,
  keptBy,
  lookOf,
  messagesVisibleFrom,
  playerOf,
} from './users'

const sessionRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'sessions', 'by_userId_and_place', userId, 'userId')

export async function fillOldFields(
  ctx: MutationCtx,
  { _id: userId }: Doc<'users'>,
): Promise<void> {
  const player = await playerOf(ctx, userId)
  const householdId = await homeIdOf(ctx, userId)
  await ctx.db.patch('users', userId, {
    householdId,
    movedInAt: householdId && (await messagesVisibleFrom(ctx, userId)),
    look: (await lookOf(ctx, userId)) ?? undefined,
    shift: player?.shift,
    keeps: await keptBy(ctx, userId),
    online: player?.online,
  })
  if (!(await coordinatesRow(ctx, userId))) await forgetOldSpot(ctx, userId)
}

async function forgetOldSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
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
  for (const { _id } of await getManyFrom(
    ctx.db,
    'whereabouts',
    'by_userId_and_place',
    userId,
    'userId',
  ))
    await ctx.db.delete('whereabouts', _id)
}
