import { getAuthUserId } from '@convex-dev/auth/server'
import { viewsOf } from './home'
import { houseOf } from './households'
import { openHome } from '../lib/homeView'
import { userOf } from '../lib/users'
import { meOf } from './users'
import { query } from '../lib/functions'
import { getWholeHousehold } from '../lib/household'

const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    if (!user) return null
    const house =
      user.householdId && (await getWholeHousehold(ctx, user.householdId))
    const home = house && (await openHome(ctx, house, user._id))
    return {
      me: await meOf(ctx, user),
      house: house ? await houseOf(ctx, house) : null,
      views: home ? viewsOf(home, user._id) : null,
    }
  },
})

export const gameApi = { current }
