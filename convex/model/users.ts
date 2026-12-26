import { getAuthUserId } from '@convex-dev/auth/server'
import { DAY, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError, v } from 'convex/values'
import { components } from '../_generated/api'
import type { QueryCtx } from '../_generated/server'
import { requireUser } from '../lib/access'
import { internalMutation, mutation, query } from '../lib/functions'
import { NO_ACCOUNT } from '../lib/account'
import { isWearable, lookValidator } from '../lib/look'
import { lookOf, shiftOf, storeLook, userOf } from '../lib/users'
import type { User } from '../lib/users'

const rateLimiter = new RateLimiter(components.rateLimiter, {
  signUp: {
    kind: 'fixed window',
    rate: 1000,
    period: DAY,
    start: 0,
    shards: 10,
  },
})

export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.union(
        v.literal('usernamePassword'),
        v.literal('usernamePasskey'),
      ),
      profile: v.object({}),
    }),
  },
  returns: v.id('users'),
  handler: async (ctx) => {
    await rateLimiter.limit(ctx, 'signUp', { throws: true })
    return await ctx.db.insert('users', {})
  },
})

export const refuseUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal('emailMagicLink'),
      profile: v.object({}),
    }),
  },
  returns: v.id('users'),
  handler: async () => {
    throw new ConvexError(NO_ACCOUNT)
  },
})

export const meOf = async (ctx: QueryCtx, { _id, householdId }: User) => ({
  _id,
  householdId: householdId ?? null,
  shift: (await shiftOf(ctx, _id)) ?? null,
  look: await lookOf(ctx, _id),
})

const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    return user ? await meOf(ctx, user) : null
  },
})

const dress = mutation({
  args: { look: lookValidator },
  handler: async (ctx, { look }) => {
    const user = await requireUser(ctx)
    if (!isWearable(look)) throw new ConvexError('That does not fit.')
    await storeLook(ctx, user._id, look)
    return null
  },
})

export const usersApi = { me, dress }
