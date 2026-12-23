import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import * as rules from './lib/driving'
import { patchHousehold } from './lib/house'
import { residentsOf } from './lib/residents'

/** Sits down at the wheel, unless somebody already does. */
export const take = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { parked = rules.START, driver } = household.driving ?? {}
    const { spot } = user
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - parked.x, spot.z - parked.z) > rules.REACH
    )
      throw new ConvexError('You are too far from the car.')
    const now = Date.now()
    const other =
      driver &&
      (await residentsOf(ctx, household._id)).find(
        ({ _id }) => _id === driver.id && _id !== user._id,
      )
    if (other && rules.isAtWheel(other, driver.since, now))
      throw new ConvexError(`${other.name ?? 'Your partner'} is driving.`)
    await patchHousehold(ctx, household, ({ driving }) => ({
      driving: { ...driving, driver: { id: user._id, since: now } },
    }))
    return null
  },
})

/**
 * Remembers where the car stands: every few seconds on the way, in case the
 * driver disappears, and for good when they get out.
 */
export const park = mutation({
  args: { at: rules.parkingValidator, leaving: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { at, leaving }) => {
    // Also for someone who has just died or gone to jail at the wheel.
    const { user, household } = await requireHousehold(ctx)
    const { driver } = household.driving ?? {}
    if (driver?.id !== user._id) return null
    if (!rules.isInTown(at)) throw new ConvexError('That is not in town.')
    await patchHousehold(ctx, household, {
      driving: { parked: at, driver: leaving ? undefined : driver },
    })
    return null
  },
})

/** Where the car was last parked. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.parkingValidator),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.driving?.parked ?? rules.START
  },
})
