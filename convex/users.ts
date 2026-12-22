import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { internalMutation, query } from './_generated/server'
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
    }
  },
})
