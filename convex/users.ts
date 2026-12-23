import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internalMutation, mutation, query } from './_generated/server'
import { requireUser } from './lib/access'
import { blobLook, isWearable, lookValidator } from './lib/look'
import { shiftValidator } from './schema'

export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal('usernamePassword'),
      profile: v.object({}),
    }),
  },
  returns: v.id('users'),
  handler: async (ctx) => await ctx.db.insert('users', {}),
})

export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id('users'),
      householdId: v.union(v.null(), v.id('households')),
      shift: v.union(v.null(), shiftValidator),
      look: v.union(v.null(), lookValidator),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    if (!user) return null
    return {
      _id: user._id,
      householdId: user.householdId ?? null,
      shift: user.shift ?? null,
      look: blobLook(user.look),
    }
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
