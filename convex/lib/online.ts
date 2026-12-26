import { internal } from '../_generated/api'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { activityOf } from './activities'
import type { Activity } from './activities'
import type { Resident } from './features'
import { endOldVisit, moveOldPresence, oldOnlineOf } from './oldPresence'

type Online = Pick<Activity<'online'>, 'endsAt' | 'nextCheckAt'>

export const onlineRow = (ctx: QueryCtx, who: Resident) =>
  activityOf(ctx, 'online', who)

export const onlineOf = async (
  ctx: QueryCtx,
  who: Resident,
): Promise<Online | null> =>
  (await onlineRow(ctx, who)) ?? (await oldOnlineOf(ctx, who.userId))

export async function storeOnline(
  ctx: MutationCtx,
  who: Resident,
  { endsAt, nextCheckAt }: Online,
): Promise<void> {
  await moveOldPresence(ctx, who.userId)
  const row = await onlineRow(ctx, who)
  if (row) {
    await ctx.db.patch('activities', row._id, { endsAt, nextCheckAt })
    return
  }
  await ctx.db.insert('activities', {
    ...who,
    kind: 'online',
    endsAt,
    nextCheckAt,
  })
  await ctx.db.patch('users', who.userId, { online: true })
}

export async function stayUntil(
  ctx: MutationCtx,
  who: Resident,
  at: number,
): Promise<void> {
  await storeOnline(ctx, who, { endsAt: at, nextCheckAt: at })
  await ctx.scheduler.runAt(at, internal.presence.checkOut, {
    userId: who.userId,
    at,
  })
}

export async function endOnline(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  await moveOldPresence(ctx, who.userId)
  const row = await onlineRow(ctx, who)
  if (row) await ctx.db.delete('activities', row._id)
  await endOldVisit(ctx, who.userId)
  await ctx.db.patch('users', who.userId, { online: false })
}

export async function extendVisit(
  ctx: MutationCtx,
  who: Resident,
  endsAt: number,
): Promise<boolean> {
  const row = await onlineRow(ctx, who)
  const now = Date.now()
  if (!row || row.endsAt <= now || row.nextCheckAt <= now) return false
  await ctx.db.patch('activities', row._id, { endsAt })
  return true
}
