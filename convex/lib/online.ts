import { internal } from '../_generated/api'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { activityOf } from './activities'
import { callOff } from './alarms'
import type { Resident } from './features'

export const onlineRow = (ctx: QueryCtx, who: Resident) =>
  activityOf(ctx, 'online', who)

const hereRow = (ctx: QueryCtx, who: Resident) => activityOf(ctx, 'here', who)

export const isPresent = async (
  ctx: QueryCtx,
  who: Resident,
): Promise<boolean> =>
  Boolean((await hereRow(ctx, who)) ?? (await onlineRow(ctx, who)))

export async function stayUntil(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  endsAt: number,
): Promise<void> {
  const who = { userId, householdId }
  const row = await onlineRow(ctx, who)
  await callOff(ctx, row)
  const job = await ctx.scheduler.runAt(
    endsAt,
    internal.model.presence.checkOut,
    { userId, at: endsAt },
  )
  if (row) await ctx.db.patch('activities', row._id, { endsAt, job })
  else
    await ctx.db.insert('activities', { ...who, kind: 'online', endsAt, job })
  if (!(await hereRow(ctx, who)))
    await ctx.db.insert('activities', { ...who, kind: 'here' })
}

export async function endOnline(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  const online = await onlineRow(ctx, who)
  await callOff(ctx, online)
  const rows = [
    online,
    await hereRow(ctx, who),
    await activityOf(ctx, 'onlineCheck', who),
  ]
  for (const row of rows) if (row) await ctx.db.delete('activities', row._id)
}
