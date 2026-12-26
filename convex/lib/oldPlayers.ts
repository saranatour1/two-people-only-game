import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import {
  homeIdOf,
  keptBy,
  lookOf,
  messagesVisibleFrom,
  playerOf,
} from './users'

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
}

export async function forgetOldPresence(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const session = await getOneFrom(
    ctx.db,
    'sessions',
    'by_userId_and_place',
    userId,
    'userId',
  )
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
