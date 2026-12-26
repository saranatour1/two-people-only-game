import { easeAngerOfBoth } from './anger'
import { requireHome } from '../lib/access'
import { learn } from '../lib/cookbook'
import { mutation } from '../lib/functions'
import * as rules from '../lib/heidepark'
import { logEvent } from '../lib/house'
import { residentsOf } from '../lib/residents'
import { patchHousehold } from '../lib/household'

const rode = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx, 'heidepark')
    if (!rules.isAtPlatform(user.spot)) return null
    const done = rules.afterRide(
      household.heidepark ?? {},
      user._id,
      Date.now(),
    )
    if (!done) return null
    await patchHousehold(ctx, household, () => ({ heidepark: done.home }))
    if (!done.together) return null
    await easeAngerOfBoth(ctx, household._id, rules.RIDE_EASES_ANGER)
    await learn(ctx, { householdId: household._id, userId: user._id }, 'ride')
    if (!done.tells) return null
    const residents = await residentsOf(ctx, household._id)
    const partner = residents.find(({ _id }) => _id !== user._id)
    await logEvent(
      ctx,
      household._id,
      `${name} and ${partner?.name ?? 'someone'} rode the big roller coaster in the Heide Park. Both say the other one screamed.`,
      { kind: 'heidepark', by: user._id },
    )
    return null
  },
})

export const heideparkApi = { rode }
