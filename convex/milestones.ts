import { v } from 'convex/values'
import type { Hooks } from './lib/features'
import { internalMutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { findMilestone, mergeMilestones } from './lib/milestones'
import { homeQuery, homeView } from './lib/homeView'

export const hooks: Hooks<'milestones'> = {
  // Nobody can take back what you did together, and nobody pays for it twice.
  movingOut: async (ctx, { householdId }) =>
    (await ctx.db.get('households', householdId))?.milestones,
  movedIn: async (ctx, { householdId }, kept) => {
    if (!kept?.reached) return
    await patchHousehold(ctx, { _id: householdId }, ({ milestones }) => ({
      milestones: {
        reached: mergeMilestones(milestones?.reached, kept.reached),
      },
    }))
  },
}

/** Called by logEvent, on its own, once the mutation that earned it is done. */
export const reach = internalMutation({
  args: { householdId: v.id('households'), ids: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { householdId, ids }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return null
    const { reached = {} } = household.milestones ?? {}
    // Two lines in one go can earn the same one.
    const fresh = ids.flatMap((id) =>
      Object.hasOwn(reached, id) ? [] : (findMilestone(id) ?? []),
    )
    if (fresh.length === 0) return null
    const now = Date.now()
    await patchHousehold(ctx, household, {
      wallet: fresh.reduce((sum, one) => sum + one.reward, household.wallet),
      milestones: {
        reached: {
          ...reached,
          ...Object.fromEntries(fresh.map(({ id }) => [id, now])),
        },
      },
    })
    // Not with logEvent: a milestone is not worth another milestone.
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

/** What this flat has reached, by id. Never reads `users`. */
export const view = homeView({
  returns: v.record(v.string(), v.number()),
  of: (home) => {
    return home.milestones?.reached ?? {}
  },
})
export const current = homeQuery(view)
