import { arrive } from './presence'
import { requireUser, requireUserId } from '../lib/access'
import { endSearch, findFlatmate, keepSearching } from '../lib/flatmates'
import { mutation } from '../lib/functions'
import { getHousehold } from '../lib/household'
import { sillyPetName } from '../lib/names'
import { foundHome, logMoveIn } from '../lib/newHome'
import { PET_LOOKS } from '../lib/petLooks'
import { pick } from '../lib/random'
import { moveIn, settleName } from '../lib/residents'
import { userOf } from '../lib/users'

const search = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    if (user.householdId) return {}
    const flatmateId = await findFlatmate(ctx, user._id)
    const flatmate = flatmateId && (await userOf(ctx, flatmateId))
    const { name, isRenamed } = await settleName(
      ctx,
      user,
      flatmate ? flatmate.name : undefined,
    )
    if (flatmate && !flatmate.householdId) {
      const { _id } = await foundHome(
        ctx,
        sillyPetName(Math.random),
        pick(PET_LOOKS),
      )
      for (const one of [flatmate, { ...user, name }]) {
        const home = (await getHousehold(ctx, _id))!
        const { name } = await moveIn(ctx, one, home)
        await logMoveIn(ctx, home, one._id, name)
      }
      await arrive(ctx, user._id, { wasEmpty: true })
    } else await keepSearching(ctx, user._id)
    return isRenamed ? { player: name } : {}
  },
})

const stop = mutation({
  args: {},
  handler: async (ctx) => {
    await endSearch(ctx, await requireUserId(ctx))
    return null
  },
})

export const flatmatesApi = { search, stop }
