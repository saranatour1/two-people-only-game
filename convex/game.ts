import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { viewsOf, viewsValidator } from './home'
import { houseOf, houseValidator } from './households'
import { isHomeOf } from './lib/homeView'
import { meOf, meValidator } from './users'

/**
 * Everything the game shows of you and your flat, in one query: whatever changes
 * in the flat then runs one query for each of you, and the game opens after one
 * question and not after three. Null for someone who is not signed in.
 *
 * Asks for nothing that changes with every step or check-in. What belongs to
 * other flats, or is only shown on one sheet, is better asked for on its own.
 */
export const current = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      me: meValidator,
      /** Null until they have a flat. */
      house: v.union(v.null(), houseValidator),
      /** What each feature shows. Null until the flat knows who lives there. */
      views: v.union(v.null(), viewsValidator),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    if (!user) return null
    const house =
      user.householdId && (await ctx.db.get('households', user.householdId))
    return {
      me: meOf(user),
      house: house ? await houseOf(ctx, house) : null,
      views:
        house && isHomeOf(house, user._id) ? viewsOf(house, user._id) : null,
    }
  },
})
