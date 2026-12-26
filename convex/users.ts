import { getAuthUserId } from '@convex-dev/auth/server'
import { DAY, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components } from './_generated/api'
import type { QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireUser } from './lib/access'
import { internalMutation, mutation } from './lib/functions'
import { isWearable, lookValidator } from './lib/look'
import { lookOf, shiftOf, storeLook, userOf } from './lib/users'
import type { User } from './lib/users'
import { shiftValidator } from './schema'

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

export const meValidator = v.object({
  _id: v.id('users'),
  householdId: v.union(v.null(), v.id('households')),
  shift: v.union(v.null(), shiftValidator),
  look: v.union(v.null(), lookValidator),
})

export const meOf = async (
  ctx: QueryCtx,
  { _id, householdId }: User,
): Promise<Infer<typeof meValidator>> => ({
  _id,
  householdId: householdId ?? null,
  shift: (await shiftOf(ctx, _id)) ?? null,
  look: await lookOf(ctx, _id),
})

export const me = query({
  args: {},
  returns: v.union(v.null(), meValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    return user ? await meOf(ctx, user) : null
  },
})

export const dress = mutation({
  args: { look: lookValidator },
  returns: v.null(),
  handler: async (ctx, { look }) => {
    const user = await requireUser(ctx)
    if (!isWearable(look)) throw new ConvexError('That does not fit.')
    await storeLook(ctx, user._id, look)
    return null
  },
})
