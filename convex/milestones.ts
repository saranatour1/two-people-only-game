import { v } from 'convex/values'
import type { Hooks } from './lib/features'
import { requireResident } from './lib/access'
import { mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { mergeMilestones, mergeStuck, withSticker } from './lib/milestones'
import { homeQuery, homeView } from './lib/homeView'

export const hooks: Hooks<'milestones'> = {
  movingOut: async (ctx, { householdId }) =>
    (await ctx.db.get('households', householdId))?.milestones,
  movedIn: async (ctx, { householdId }, kept) => {
    if (!kept?.reached) return
    await patchHousehold(ctx, { _id: householdId }, ({ milestones }) => ({
      milestones: {
        reached: mergeMilestones(milestones?.reached, kept.reached),
        stuck: mergeStuck(milestones?.stuck, kept.stuck),
      },
    }))
  },
}

export const stick = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { household } = await requireResident(ctx)
    const { milestones = {} } = household
    const stuck = withSticker(milestones, id)
    if (stuck)
      await patchHousehold(ctx, household, {
        milestones: { ...milestones, stuck },
      })
    return null
  },
})

export const stickers = homeView({
  returns: v.array(v.string()),
  of: ({ milestones }) => milestones?.stuck ?? [],
})
export const view = homeView({
  returns: v.record(v.string(), v.number()),
  of: (home) => {
    return home.milestones?.reached ?? {}
  },
})
export const current = homeQuery(view)
