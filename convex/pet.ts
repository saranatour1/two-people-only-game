import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { petPlace } from './lib/pet'
import { petPlaceValidator } from './schema'

/** Where the pet of your flat is. Never reads `users`, like players.current. */
export const place = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), petPlaceValidator),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return petPlace(home)
  },
})
