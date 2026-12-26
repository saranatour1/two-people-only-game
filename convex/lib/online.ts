import { internal } from '../_generated/api'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { activityOf } from './activities'
import type { Activity } from './activities'
import type { Resident } from './features'

type Online = { endsAt: number; nextCheckAt: number }

export const onlineRow = (ctx: QueryCtx, who: Resident) =>
  activityOf(ctx, 'online', who)

const checkRow = (ctx: QueryCtx, who: Resident) =>
  activityOf(ctx, 'onlineCheck', who)

export async function onlineOf(
  ctx: QueryCtx,
  who: Resident,
): Promise<Online | null> {
  const [row, check] = await Promise.all([
    onlineRow(ctx, who),
    checkRow(ctx, who),
  ])
  if (!row) return null
  const old = 'nextCheckAt' in row ? row.nextCheckAt : undefined
  const nextCheckAt = check?.endsAt ?? old ?? row.endsAt
  return { endsAt: row.endsAt, nextCheckAt }
}

async function store(
  ctx: MutationCtx,
  who: Resident,
  kind: 'online' | 'onlineCheck',
  endsAt: number,
): Promise<void> {
  const row = await activityOf(ctx, kind, who)
  if (row?.endsAt === endsAt) return
  if (row) await ctx.db.patch('activities', row._id, { endsAt })
  else {
    const { householdId, userId } = who
    await ctx.db.insert('activities', { householdId, userId, kind, endsAt })
  }
}

export async function storeOnline(
  ctx: MutationCtx,
  who: Resident,
  { endsAt, nextCheckAt }: Online,
): Promise<void> {
  await store(ctx, who, 'online', endsAt)
  await store(ctx, who, 'onlineCheck', nextCheckAt)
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
  const rows = [await onlineRow(ctx, who), await checkRow(ctx, who)]
  for (const row of rows) if (row) await ctx.db.delete('activities', row._id)
}

export async function extendVisit(
  ctx: MutationCtx,
  who: Resident,
  endsAt: number,
): Promise<boolean> {
  const online = await onlineOf(ctx, who)
  const now = Date.now()
  if (!online || online.endsAt <= now || online.nextCheckAt <= now) return false
  await store(ctx, who, 'online', endsAt)
  return true
}

export async function gatherOnline(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  const [online, check] = [await onlineRow(ctx, who), await checkRow(ctx, who)]
  if (!check) return
  if (online)
    await ctx.db.patch('activities', online._id, { nextCheckAt: check.endsAt })
  await ctx.db.delete('activities', check._id)
}

export async function splitOnline(
  ctx: MutationCtx,
  row: Activity<'online'>,
): Promise<void> {
  const { _id, userId, householdId, endsAt } = row
  if (!('nextCheckAt' in row) || row.nextCheckAt === undefined) return
  if (!(await checkRow(ctx, row)))
    await store(ctx, row, 'onlineCheck', row.nextCheckAt)
  await ctx.db.replace('activities', _id, {
    ...{ userId, householdId, kind: 'online', endsAt },
  })
}
