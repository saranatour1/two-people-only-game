import { easeAngerOfBoth } from './anger'
import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { requireHome } from '../lib/access'
import { learn } from '../lib/cookbook'
import { mutation } from '../lib/functions'
import * as rules from '../lib/heidepark'
import { logEvent } from '../lib/house'
import { residentsOf } from '../lib/residents'
import { patchHousehold } from '../lib/household'

const REMEMBERS_EVENTS = 25
async function wroteLately(
  ctx: QueryCtx,
  householdId: Id<'households'>,
  text: string,
) {
  const lately = await ctx.db
    .query('events')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .order('desc')
    .take(REMEMBERS_EVENTS)
  return lately.some((event) => event.text === text)
}

const rode = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx, 'heidepark')
    const ride = rules.rideAt(user.spot)
    if (!ride) return null
    const residents = await residentsOf(ctx, household._id)
    const partner = residents.find(({ _id }) => _id !== user._id)
    const done = rules.afterRide(household.heidepark ?? {}, {
      by: user._id,
      ride,
      theirs: rules.rideAt(partner?.spot),
      now: Date.now(),
    })
    if (!done) return null
    await patchHousehold(ctx, household, () => ({ heidepark: done.home }))
    if (!done.together) return null
    await easeAngerOfBoth(ctx, household._id, rules.RIDE_EASES_ANGER)
    if (rules.isCoaster(ride))
      await learn(ctx, { householdId: household._id, userId: user._id }, 'ride')
    if (!done.tells) return null
    const names = [name, partner?.name ?? 'someone']
    const texts = [names, [...names].reverse()].map(([first, second]) =>
      rules.DIARY[ride]({ name: first, partner: second }),
    )
    if (!rules.isCoaster(ride))
      for (const text of texts)
        if (await wroteLately(ctx, household._id, text)) return null
    await logEvent(ctx, household._id, texts[0], {
      kind: rules.isCoaster(ride) ? 'heidepark' : 'heidepark-ride',
      by: user._id,
    })
    return null
  },
})

export const heideparkApi = { rode }
