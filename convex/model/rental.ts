import { ConvexError, v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { mutation } from '../lib/functions'
import { requireHome, requireHousehold } from '../lib/access'
import { canDrive } from '../lib/drinks'
import { isInTown, parkingValidator } from '../lib/driving'
import type { Hooks } from '../lib/features'
import { homeView } from '../lib/homeView'
import { logEvent } from '../lib/house'
import * as rules from '../lib/rental'
import { residentsOf } from '../lib/residents'
import type { User } from '../lib/users'
import { getHousehold, patchHousehold } from '../lib/household'

async function handBack(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  rider: Pick<User, '_id' | 'name'>,
  badSpot?: rules.BadSpot,
): Promise<void> {
  const household = (await getHousehold(ctx, householdId, 'clock', 'rental'))!
  const { rental = rules.NOTHING, wallet, clock } = household
  const { [rider._id]: ride, ...rides } = rental.rides
  if (!ride) return
  const isFree = rules.isOwn(ride.id)
  const place = rental.parked[ride.id]
  const parked = place
    ? { ...rental.parked, [ride.id]: { ...place, at: Date.now() } }
    : rental.parked
  const cost = isFree
    ? 0
    : Math.min(wallet, rules.costOf(ride.since, clock?.pausedAt ?? Date.now()))
  const bad = !isFree && badSpot && rules.BAD_SPOTS[badSpot]
  const fine = Math.min(wallet - cost, bad ? bad.fine : 0)
  await patchHousehold(ctx, household, {
    rental: { parked, rides },
    ...(cost + fine > 0 && { wallet: wallet - cost - fine }),
  })
  const name = rider.name ?? 'Someone'
  const thing = rules.KINDS[rules.findVehicle(ride.id)!.kind].name.toLowerCase()
  if (cost > 0)
    await logEvent(
      ctx,
      householdId,
      `${name}’s ${thing} went back. That was €${cost}.`,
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
}

export const hooks: Hooks<'rental'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await getHousehold(ctx, householdId, 'rental')
    if (!household?.rental?.rides[userId]) return undefined
    const rider = await ctx.db.get('users', userId)
    await handBack(ctx, householdId, { _id: userId, name: rider?.name })
    return undefined
  },
}

const rent = mutation({
  args: { id: v.string(), badSpot: v.optional(rules.badSpotValidator) },
  handler: async (ctx, { id, badSpot }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'drinks',
      'rental',
      'trouble',
    )
    const one = rules.findVehicle(id)
    if (!one) throw new ConvexError('That one is not for rent.')
    const now = Date.now()
    if (!canDrive(household.drinks?.players?.[user._id], now))
      throw new ConvexError('You have been drinking. Walk, it is not far.')
    const before = household.rental ?? rules.NOTHING
    const { spot } = user
    const stolen = rules.isOwn(id) ? household.trouble?.bike : undefined
    if (stolen && !stolen.back) throw new ConvexError('Your bike is gone.')
    const at = stolen
      ? { ...one, ...(stolen.at ?? spot) }
      : rules.placeOf(before, one, now)
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - at.x, spot.z - at.z) > rules.REACH
    )
      throw new ConvexError('You are too far away from it.')

    const { x, z, turn } = at
    const mine = before.rides[user._id]
    if (mine?.id === id && !rules.isOwn(id)) {
      await patchHousehold(ctx, household, {
        rental: {
          ...before,
          parked: { ...before.parked, [id]: { x, z, turn, at: now } },
        },
      })
      return null
    }

    const residents = await residentsOf(ctx, household._id)
    for (const [riderId, ride] of Object.entries(before.rides)) {
      const rider = residents.find(({ _id }) => _id === riderId)
      const isMine = riderId === user._id
      if (!isMine && ride.id !== id) continue
      if (!isMine && rider && rules.isTheirs(ride, rider, now))
        throw new ConvexError(`${rider.name ?? 'Your partner'} has that one.`)
      await handBack(
        ctx,
        household._id,
        rider ?? { _id: riderId as Id<'users'> },
        isMine ? badSpot : undefined,
      )
    }

    const { wallet, rental = rules.NOTHING } = (await getHousehold(
      ctx,
      household._id,
      'rental',
    ))!
    if (!rules.isOwn(id) && wallet < rules.PER_HOUR)
      throw new ConvexError(
        `It costs €${rules.PER_HOUR} an hour. You have €${wallet}.`,
      )
    await patchHousehold(ctx, household, {
      rental: {
        parked: { ...rules.swept(rental, now), [id]: { x, z, turn, at: now } },
        rides: { ...rental.rides, [user._id]: { id, since: now } },
      },
    })
    if (rules.isOwn(id)) return null
    await logEvent(
      ctx,
      household._id,
      `${name} rented an ${rules.KINDS[one.kind].name.toLowerCase()}.`,
      { kind: 'rental', by: user._id },
    )
    return null
  },
})

const park = mutation({
  args: {
    at: v.optional(parkingValidator),
    leaving: v.boolean(),
    badSpot: v.optional(rules.badSpotValidator),
  },
  handler: async (ctx, { at, leaving, badSpot }) => {
    const { user, household } = await requireHousehold(ctx, 'rental', 'trouble')
    const { rental = rules.NOTHING } = household
    const ride = rental.rides[user._id]
    if (!ride) return null
    const now = Date.now()
    if (at) {
      if (!isInTown(at)) throw new ConvexError('That is not in town.')
      const { trouble } = household
      const stolen = rules.isOwn(ride.id) ? trouble?.bike : undefined
      await patchHousehold(ctx, household, {
        rental: {
          ...rental,
          parked: { ...rental.parked, [ride.id]: { ...at, at: now } },
        },
        ...(stolen?.back && {
          trouble: { ...trouble, bike: { ...stolen, at } },
        }),
      })
    }
    if (!leaving) return null
    await handBack(
      ctx,
      household._id,
      user,
      at && !rules.isInRow(at) ? badSpot : undefined,
    )
    return null
  },
})

export const view = homeView(
  ['rental'],
  ({ rental }) => rental ?? rules.NOTHING,
)

export const rentalApi = { rent, park }
