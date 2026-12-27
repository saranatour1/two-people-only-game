import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { REFUSALS, doingOf } from './doing'
import { closedNow } from './hours'
import type { OpensId } from './hours'
import { withSpot } from './coordinates'
import { userOf, withShift } from './users'
import type { User } from './users'
import { homeTime } from './clock'
import { getHousehold, getParts } from './household'
import type { HomePart, Household } from './household'

export async function requireUserId(ctx: MutationCtx): Promise<Id<'users'>> {
  const userId = await getAuthUserId(ctx)
  if (!userId) throw new ConvexError('Sign in first.')
  return userId
}

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<User> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  if (!user) throw new ConvexError('Sign in first.')
  return user
}

export async function requireResident<Read extends HomePart = never>(
  ctx: QueryCtx | MutationCtx,
  ...parts: Array<Read>
) {
  const user = await requireUser(ctx)
  const household =
    user.householdId && (await getHousehold(ctx, user.householdId, ...parts))
  if (!household) throw new ConvexError('You do not live in a house yet.')
  return { user, household, name: user.name ?? 'Someone' }
}

export async function requireHousehold<Read extends HomePart = never>(
  ctx: MutationCtx,
  ...parts: Array<Read>
) {
  const { user, household, name } = await requireResident(ctx, ...parts)
  const working = await withShift(ctx, user)
  return { user: await withSpot(ctx, working), household, name }
}

export async function requireHome<Read extends HomePart = never>(
  ctx: MutationCtx,
  ...parts: Array<Read>
) {
  const caller = await requireHousehold<Read | 'players'>(
    ctx,
    'players',
    ...parts,
  )
  const { state } = doingOf(caller.user, caller.household, Date.now())
  if (state !== 'free') throw new ConvexError(REFUSALS[state])
  return caller
}

export async function homeTimeIn(
  ctx: QueryCtx,
  { _id }: Pick<Household, '_id'>,
  at = Date.now(),
): Promise<number> {
  const { clock } = await getParts(ctx, _id, 'clock')
  return homeTime(clock, at)
}

export async function requireOpen(
  ctx: QueryCtx,
  household: Pick<Household, '_id'>,
  id: OpensId,
): Promise<void> {
  const closed = closedNow(id, await homeTimeIn(ctx, household))
  if (closed) throw new ConvexError(`${closed}.`)
}
