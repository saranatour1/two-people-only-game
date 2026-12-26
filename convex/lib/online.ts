import type { Doc } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { Resident } from './features'
import { moveOldPresence, oldOnlineOf } from './oldPresence'

type Online = Pick<Doc<'features'>, 'endsAt' | 'nextCheckAt'>

export const onlineRow = async (
  ctx: QueryCtx,
  { userId, householdId }: Resident,
) =>
  await ctx.db
    .query('features')
    .withIndex('by_householdId_and_kind_and_userId', (q) =>
      q
        .eq('householdId', householdId)
        .eq('kind', 'online')
        .eq('userId', userId),
    )
    .unique()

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
    await ctx.db.patch('features', row._id, { endsAt, nextCheckAt })
    return
  }
  const online = { kind: 'online' as const, endsAt, nextCheckAt }
  await ctx.db.insert('features', { ...who, ...online })
  await ctx.db.patch('users', who.userId, { online: true })
}

export async function endOnline(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  await moveOldPresence(ctx, who.userId)
  const row = await onlineRow(ctx, who)
  if (row) await ctx.db.delete('features', row._id)
  await ctx.db.patch('users', who.userId, { online: false })
}

export async function extendVisit(
  ctx: MutationCtx,
  who: Resident,
  endsAt: number,
): Promise<boolean> {
  const row = await onlineRow(ctx, who)
  if (!row || row.endsAt <= Date.now()) return false
  await ctx.db.patch('features', row._id, { endsAt })
  return true
}
