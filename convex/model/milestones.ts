import { v } from 'convex/values'
import type { Hooks } from '../lib/features'
import { requireResident } from '../lib/access'
import { mutation } from '../lib/functions'
import { mergeMilestones, mergeStuck, withSticker } from '../lib/milestones'
import { homeQuery, homeView } from '../lib/homeView'
import { getHousehold, patchHousehold } from '../lib/household'

export const hooks: Hooks<'milestones'> = {
  movingOut: async (ctx, { householdId }) =>
    (await getHousehold(ctx, householdId, 'milestones'))?.milestones,
  movedIn: async (ctx, { householdId }, kept) => {
    if (!kept?.reached) return
    await patchHousehold(
      ctx,
      { _id: householdId },
      'milestones',
      ({ milestones }) => ({
        milestones: {
          reached: mergeMilestones(milestones?.reached, kept.reached),
          stuck: mergeStuck(milestones?.stuck, kept.stuck),
        },
      }),
    )
  },
}

const stick = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const { household } = await requireResident(ctx, 'milestones')
    const { milestones = {} } = household
    const stuck = withSticker(milestones, id)
    if (stuck)
      await patchHousehold(ctx, household, {
        milestones: { ...milestones, stuck },
      })
    return null
  },
})

export const stickers = homeView(({ milestones }) => milestones?.stuck ?? [])
export const view = homeView((home) => {
  return home.milestones?.reached ?? {}
})
const current = homeQuery(view)

export const milestonesApi = { stick, current }
