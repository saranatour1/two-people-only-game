import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

export type AlarmName = 'event' | 'food' | 'fun'
type Planned = { endsAt: number; job?: Id<'_scheduled_functions'> }

export const isStillPlanned = ({ endsAt, job }: Planned, now: number) =>
  job !== undefined && endsAt > now

export async function callOff(
  ctx: MutationCtx,
  planned: Planned | null | undefined,
): Promise<void> {
  if (planned?.job && isStillPlanned(planned, Date.now()))
    await ctx.scheduler.cancel(planned.job)
}

export async function alarmsOf(
  ctx: MutationCtx,
  householdId: Id<'households'>,
) {
  const rows = await ctx.db
    .query('activities')
    .withIndex('by_householdId_and_kind_and_userId', (q) =>
      q.eq('householdId', householdId).eq('kind', 'alarm'),
    )
    .collect()
  return rows.flatMap((row) => (row.kind === 'alarm' ? [row] : []))
}

export async function setAlarm(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  name: AlarmName,
  planned: Required<Planned>,
): Promise<void> {
  const row = (await alarmsOf(ctx, householdId)).find(
    (one) => one.name === name,
  )
  await callOff(ctx, row)
  if (row) await ctx.db.patch('activities', row._id, planned)
  else
    await ctx.db.insert('activities', {
      householdId,
      kind: 'alarm',
      name,
      ...planned,
    })
}

export async function callOffAlarms(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  which: ReadonlyArray<AlarmName> = ['event', 'food', 'fun'],
): Promise<void> {
  for (const row of await alarmsOf(ctx, householdId)) {
    if (!which.includes(row.name)) continue
    await callOff(ctx, row)
    await ctx.db.delete('activities', row._id)
  }
}
