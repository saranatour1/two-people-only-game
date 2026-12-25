import { v } from 'convex/values'
import type { Hooks } from './lib/features'
import { requireResident } from './lib/access'
import { internalMutation, mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import {
  findMilestone,
  mergeMilestones,
  mergeStuck,
  withSticker,
} from './lib/milestones'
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

export const reach = internalMutation({
  args: { householdId: v.id('households'), ids: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { householdId, ids }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return null
    const { reached = {} } = household.milestones ?? {}
    const fresh = ids.flatMap((id) =>
      Object.hasOwn(reached, id) ? [] : (findMilestone(id) ?? []),
    )
    if (fresh.length === 0) return null
    const now = Date.now()
    await patchHousehold(ctx, household, {
      wallet: fresh.reduce((sum, one) => sum + one.reward, household.wallet),
      milestones: {
        ...household.milestones,
        reached: {
          ...reached,
          ...Object.fromEntries(fresh.map(({ id }) => [id, now])),
        },
      },
    })
    for (const { name, reward } of fresh)
      await ctx.db.insert('events', {
        householdId,
        text: `Milestone: ${name}`,
        kind: 'milestone',
        money: reward,
      })
    return null
  },
})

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
