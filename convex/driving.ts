import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import { canDrive } from './lib/drinks'
import * as rules from './lib/driving'
import { mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { residentsOf } from './lib/residents'
import { homeQuery, homeView } from './lib/homeView'

/** Where the car is right now, also with somebody at the wheel. */
export async function carAt(
  ctx: MutationCtx,
  { _id, driving }: Doc<'households'>,
  now: number,
): Promise<{ x: number; z: number }> {
  const { parked = rules.FIRST_PARKING, driver } = driving ?? {}
  const atWheel =
    driver &&
    (await residentsOf(ctx, _id)).find(
      (one) => one._id === driver.id && rules.isAtWheel(one, driver.since, now),
    )
  // Whoever has just got in is still beside it.
  return atWheel?.spot?.gesture?.id === 'drive' ? atWheel.spot : parked
}

/** Sits down at the wheel, unless somebody already does. */
export const take = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { parked = rules.FIRST_PARKING, driver } = household.driving ?? {}
    const { spot } = user
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - parked.x, spot.z - parked.z) > rules.CAR_DOOR_REACH_M
    )
      throw new ConvexError('You are too far from the car.')
    const now = Date.now()
    if (!canDrive(household.drinks?.players?.[user._id], now))
      throw new ConvexError(
        'You have been drinking. Walk, or let someone sober drive.',
      )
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
export const view = homeView({
  returns: rules.parkingValidator,
  of: (home) => {
    return home.driving?.parked ?? rules.FIRST_PARKING
  },
})
export const current = homeQuery(view)
