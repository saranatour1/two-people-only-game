import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { REFUSALS, doingOf } from './doing'
import { closedNow } from './hours'
import type { OpensId } from './hours'
import { withSpot } from './whereabouts'

/** Only who is asking. Reads nothing that changes while they play. */
export async function requireUserId(ctx: MutationCtx): Promise<Id<'users'>> {
  const userId = await getAuthUserId(ctx)
  if (!userId) throw new ConvexError('Sign in first.')
  return userId
}

export async function requireUser(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<'users'>> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await ctx.db.get('users', userId))
  if (!user) throw new ConvexError('Sign in first.')
  return user
}

/**
 * The caller and the house they live in, for queries: it does not say where the
 * caller is. The house is never taken from an argument.
 */
export async function requireResident(ctx: QueryCtx | MutationCtx) {
  const user = await requireUser(ctx)
  const household =
    user.householdId && (await ctx.db.get('households', user.householdId))
  if (!household) throw new ConvexError('You do not live in a house yet.')
  return { user, household, name: user.name ?? 'Someone' }
}

/** The same for mutations, with where the caller is. */
export async function requireHousehold(ctx: MutationCtx) {
  const caller = await requireResident(ctx)
  return { ...caller, user: await withSpot(ctx, caller.user) }
}

/** Like `requireHousehold`, for things you can only do while you are home and free. */
export async function requireHome(ctx: MutationCtx) {
  const caller = await requireHousehold(ctx)
  const { state } = doingOf(caller.user, caller.household, Date.now())
  if (state !== 'free') throw new ConvexError(REFUSALS[state])
  return caller
}

/** For what only works while a place in town is open. */
export function requireOpen(id: OpensId) {
  const closed = closedNow(id, Date.now())
  if (closed) throw new ConvexError(`${closed}.`)
}
