import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { viewsOf, viewsValidator } from './home'
import { houseOf, houseValidator } from './households'
import { isHomeOf } from './lib/homeView'
import { userOf } from './lib/users'
import { meOf, meValidator } from './users'

export const current = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      me: meValidator,
      house: v.union(v.null(), houseValidator),
      views: v.union(v.null(), viewsValidator),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    if (!user) return null
    const house =
      user.householdId && (await ctx.db.get('households', user.householdId))
    return {
      me: await meOf(ctx, user),
      house: house ? await houseOf(ctx, house) : null,
      views:
        house && isHomeOf(house, user._id) ? viewsOf(house, user._id) : null,
    }
  },
})
