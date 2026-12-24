import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation } from './lib/functions'
import { requireHome, requireHousehold } from './lib/access'
import { canDrive } from './lib/drinks'
import { isInTown, parkingValidator } from './lib/driving'
import { homeView } from './lib/homeView'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/rental'
import { residentsOf } from './lib/residents'

/**
 * Ends a ride and takes the money for its minutes, as far as there is any. The
 * same goes for the fine, if it was left in a bad spot. Returns what that came to.
 */
async function handBack(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  rider: Pick<Doc<'users'>, '_id' | 'name'>,
  endedAt: number,
  badSpot?: rules.BadSpot,
): Promise<number> {
  const household = (await ctx.db.get('households', householdId))!
  const { rental = rules.NOTHING, wallet } = household
  const { [rider._id]: ride, ...rides } = rental.rides
  if (!ride) return 0
  const cost = Math.min(wallet, rules.minutesCost(ride.since, endedAt))
  const bad = badSpot && rules.BAD_SPOTS[badSpot]
  const fine = Math.min(wallet - cost, bad?.fine ?? 0)
  await patchHousehold(ctx, household, {
    rental: { ...rental, rides },
    ...(cost + fine > 0 && { wallet: wallet - cost - fine }),
  })
  const name = rider.name ?? 'Someone'
  const thing = rules.KINDS[rules.findVehicle(ride.id)!.kind].name.toLowerCase()
  // Unlocking has its own line already.
  if (cost > 0)
    await logEvent(
      ctx,
      householdId,
      `${name} handed the ${thing} back. The minutes came to €${cost}.`,
      { kind: 'rental', by: rider._id, money: -cost },
    )
  if (bad)
    await logEvent(
      ctx,
      householdId,
      `${name} left the ${thing} ${bad.where}. ${rules.BRAND} sent a photo and a fine.`,
      {
        kind: 'rental',
        by: rider._id,
        ...(fine > 0 && { money: -fine }),
      },
    )
  return fine
}

/** Unlocks one that is close by and that nobody is riding. */
export const rent = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx)
    const one = rules.findVehicle(id)
    if (!one) throw new ConvexError('That one is not for rent.')
    const now = Date.now()
    if (!canDrive(household.drinks?.players?.[user._id], now))
      throw new ConvexError('You have been drinking. Walk, it is not far.')
    const before = household.rental ?? rules.NOTHING
    const at = rules.placeOf(before, one, now)
    const { spot } = user
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - at.x, spot.z - at.z) > rules.REACH
    )
      throw new ConvexError('You are too far away from it.')

    const residents = await residentsOf(ctx, household._id)
    for (const [riderId, ride] of Object.entries(before.rides)) {
      const rider = residents.find(({ _id }) => _id === riderId)
      const isMine = riderId === user._id
      if (!isMine && ride.id !== id) continue
      if (!isMine && rider && rules.isRiding(rider, ride.since, now))
        throw new ConvexError(`${rider.name ?? 'Your partner'} has that one.`)
      // They vanished on the way, and pay for as long as anybody knows of.
      await handBack(
        ctx,
        household._id,
        rider ?? { _id: riderId as Id<'users'> },
        before.parked[ride.id]?.at ?? ride.since,
      )
    }

    const { wallet, rental = rules.NOTHING } = (await ctx.db.get(
      'households',
      household._id,
    ))!
    const { name: thing, unlock } = rules.KINDS[one.kind]
    if (wallet < unlock)
      throw new ConvexError(
        `Unlocking it costs €${unlock}. You have €${wallet}.`,
      )
    const { x, z, turn } = at
    await patchHousehold(ctx, household, {
      wallet: wallet - unlock,
      rental: {
        parked: { ...rules.swept(rental, now), [id]: { x, z, turn, at: now } },
        rides: { ...rental.rides, [user._id]: { id, since: now } },
      },
    })
    await logEvent(
      ctx,
      household._id,
      `${name} rented an ${thing.toLowerCase()}.`,
      { kind: 'rental', by: user._id, money: -unlock },
    )
    return null
  },
})

/**
 * Remembers where it is: now and then on the way, in case the rider disappears,
 * and for good when they get off. Without `at` it stays where it was last seen,
 * for a rider whose page was closed on the way. Only the browser can see what
 * the ground is made of, so it says when that is a bad spot. Returns the fine.
 */
export const park = mutation({
  args: {
    at: v.optional(parkingValidator),
    leaving: v.boolean(),
    badSpot: v.optional(rules.badSpotValidator),
  },
  returns: v.number(),
  handler: async (ctx, { at, leaving, badSpot }) => {
    // Also for someone who has just died or gone to jail on the way.
    const { user, household } = await requireHousehold(ctx)
    const { rental = rules.NOTHING } = household
    const ride = rental.rides[user._id]
    if (!ride) return 0
    const now = Date.now()
    if (at) {
      if (!isInTown(at)) throw new ConvexError('That is not in town.')
      await patchHousehold(ctx, household, {
        rental: {
          ...rental,
          parked: { ...rental.parked, [ride.id]: { ...at, at: now } },
        },
      })
    }
    if (!leaving) return 0
    return await handBack(
      ctx,
      household._id,
      user,
      at ? now : (rental.parked[ride.id]?.at ?? ride.since),
      at && !rules.isInRow(at) ? badSpot : undefined,
    )
  },
})

/** Which ones are not in their rows, and who has one. Never reads `users`. */
export const view = homeView({
  returns: rules.stateValidator,
  of: ({ rental }) => rental ?? rules.NOTHING,
})
