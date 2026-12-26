import { getAuthUserId } from '@convex-dev/auth/server'
import { viewsOf } from './home'
import { houseOf } from './households'
import { isHomeOf } from './lib/homeView'
import { userOf } from './lib/users'
import { meOf } from './users'
import { query } from './lib/functions'
import { getWholeHousehold } from './lib/household'

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    if (!user) return null
    const house =
      user.householdId && (await getWholeHousehold(ctx, user.householdId))
    return {
      me: await meOf(ctx, user),
      house: house ? await houseOf(ctx, house) : null,
      views:
        house && isHomeOf(house, user._id) ? viewsOf(house, user._id) : null,
    }
  },
})
