import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError } from 'convex/values'
import type { Doc } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export async function requireUser(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<'users'>> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await ctx.db.get('users', userId))
  if (!user) throw new ConvexError('Sign in first.')
  return user
}

/** The caller and the house they live in. The house is never taken from an argument. */
export async function requireHousehold(ctx: QueryCtx | MutationCtx) {
  const user = await requireUser(ctx)
  const household =
    user.householdId && (await ctx.db.get('households', user.householdId))
  if (!household) throw new ConvexError('You do not live in a house yet.')
  return { user, household, name: user.name ?? 'Someone' }
}
