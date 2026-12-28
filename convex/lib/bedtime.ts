import { internal } from '../_generated/api'
import type { MutationCtx } from '../_generated/server'
import { activityOf } from './activities'
import { callOff } from './alarms'
import type { Resident } from './features'

export async function sendToBedAt(
  ctx: MutationCtx,
  who: Resident,
  at: number,
): Promise<void> {
  await forgetBedtime(ctx, who)
  const { userId } = who
  const job = await ctx.scheduler.runAt(at, internal.model.sleep.bedtime, {
    userId,
    at,
  })
  await ctx.db.insert('activities', {
    ...who,
    kind: 'bedtime',
    endsAt: at,
    job,
  })
}

export async function forgetBedtime(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  const row = await activityOf(ctx, 'bedtime', who)
  if (!row) return
  await callOff(ctx, row)
  await ctx.db.delete('activities', row._id)
}
