import { getAuthUserId } from '@convex-dev/auth/server'
import { DAY, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import { query } from './_generated/server'
import { requireUser } from './lib/access'
import { internalMutation, mutation } from './lib/functions'
import { blobLook, isWearable, lookValidator } from './lib/look'
import { shiftValidator } from './schema'

// A day starts at midnight UTC. In shards, because hashing a password takes long
// enough for two people who sign up at once to run into each other's count.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  signUp: {
    kind: 'fixed window',
    rate: 1000,
    period: DAY,
    start: 0,
    shards: 10,
  },
})

/**
 * Runs for new accounts only, never when somebody signs in. Throwing undoes the
 * whole sign-up, so one that fails does not count.
 */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal('usernamePassword'),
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

/** What players see of themselves. */
export const meOf = (user: Doc<'users'>): Infer<typeof meValidator> => ({
  _id: user._id,
  householdId: user.householdId ?? null,
  shift: user.shift ?? null,
  look: blobLook(user.look),
})

/** For pages from before `game.current`. */
export const me = query({
  args: {},
  returns: v.union(v.null(), meValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    return user ? meOf(user) : null
  },
})

/** Changes how the caller looks, for themselves and for their partner. */
export const dress = mutation({
  args: { look: lookValidator },
  returns: v.null(),
  handler: async (ctx, { look }) => {
    const user = await requireUser(ctx)
    if (!isWearable(look)) throw new ConvexError('That does not fit.')
    await ctx.db.patch('users', user._id, { look })
    return null
  },
})
