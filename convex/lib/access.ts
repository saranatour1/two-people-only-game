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
import { getHousehold } from './household'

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

export async function requireResident(ctx: QueryCtx | MutationCtx) {
  const user = await requireUser(ctx)
  const household =
    user.householdId && (await getHousehold(ctx, user.householdId))
  if (!household) throw new ConvexError('You do not live in a house yet.')
  return { user, household, name: user.name ?? 'Someone' }
}

export async function requireHousehold(ctx: MutationCtx) {
  const caller = await requireResident(ctx)
  const user = await withShift(ctx, caller.user)
  return { ...caller, user: await withSpot(ctx, user) }
}

export async function requireHome(ctx: MutationCtx) {
  const caller = await requireHousehold(ctx)
  const { state } = doingOf(caller.user, caller.household, Date.now())
  if (state !== 'free') throw new ConvexError(REFUSALS[state])
  return caller
}

export function requireOpen(id: OpensId) {
  const closed = closedNow(id, Date.now())
  if (closed) throw new ConvexError(`${closed}.`)
}
