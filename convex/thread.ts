import { ConvexError, v } from 'convex/values'
import { rememberDeed } from './favourite'
import { raised } from './house'
import { requireHome } from './lib/access'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { petPlace, requirePet } from './lib/pet'
import { FUN_PER_GAME, countsNow } from './lib/thread'

/**
 * It has caught the thread often enough for a game. Says whether that counted:
 * your partner may have played with it a moment ago.
 */
export const played = mutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    requirePet(household)
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not in the flat.')
    const { petName, species, needs, care = {} } = household
    if (petPlace(household).at !== 'flat')
      throw new ConvexError(`${petName} is busy with something else.`)
    const now = Date.now()
    if (!countsNow(care.chasedAt, now)) return false
    const fun = raised('fun', needs.fun, FUN_PER_GAME, now)
    await patchHousehold(ctx, household, {
      needs: { ...needs, fun },
      care: { ...care, chasedAt: now },
    })
    await rememberDeed(ctx, household._id, user._id, 'chased')
    await scheduleNeedAlarm(ctx, household._id, 'fun', fun)
    await logEvent(
      ctx,
      household._id,
      species === 'dog'
        ? `${petName} chased a thread through the whole flat. ${name} was at the other end of it.`
        : `${petName} hunted down a thread that ${name} was pulling. It cost nothing.`,
      { kind: 'care', by: user._id },
    )
    return true
  },
})
