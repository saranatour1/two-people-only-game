import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { internalQuery } from '../_generated/server'
import { requireUser, requireUserId } from '../lib/access'
import {
  partnerStepOf,
  stepOf,
  storeStep,
  updateStoredStep,
} from '../lib/coordinates'
import type { Going, Spot } from '../lib/coordinates'
import { mutation, query } from '../lib/functions'
import { openRoom } from '../lib/rooms'
import { goingValidator, spotValidator } from '../lib/spot'
import { homeIdOf } from '../lib/users'
import { flatOpenToCaller, otherPeopleInside } from '../lib/visiting'

const MAX_GESTURE_LENGTH = 20

export async function step(ctx: MutationCtx, spot: Spot, going?: Going) {
  if (spot.gesture && spot.gesture.id.length > MAX_GESTURE_LENGTH)
    throw new ConvexError('Nobody can move like that.')
  if (await updateStoredStep(ctx, await requireUserId(ctx), spot, going)) return
  const user = await requireUser(ctx)
  if (!user.householdId)
    throw new ConvexError('You do not live in a house yet.')
  await storeStep(ctx, user._id, spot, going)
  await openRoom(ctx, user.householdId)
}

const walk = mutation({
  args: { spot: spotValidator, going: v.optional(goingValidator) },
  handler: async (ctx, { spot, going }) => {
    await step(ctx, spot, going)
    return null
  },
})

export async function partnerOf(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  return (
    userId && (await partnerStepOf(ctx, userId, await homeIdOf(ctx, userId)))
  )
}

const partnerStep = query({
  args: {},
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    return other?.step ? { userId: other.userId, ...other.step } : null
  },
})

const stepsInside = query({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside) return []
    const { residents, guests } = await otherPeopleInside(ctx, inside)
    const found = await Promise.all(
      [
        ...residents.map((userId) => ({ userId, place: 'flat' })),
        ...guests.map(({ userId }) => ({ userId, place: 'visit' })),
      ].map(async ({ userId, place }) => {
        const step = await stepOf(ctx, userId)
        return step?.spot.place === place ? [{ userId, ...step }] : []
      }),
    )
    return found.flat()
  },
})

export const spots = internalQuery({
  args: { userIds: v.array(v.id('users')) },
  returns: v.array(v.union(v.null(), spotValidator)),
  handler: async (ctx, { userIds }) =>
    await Promise.all(
      userIds.map(async (id) => (await stepOf(ctx, id))?.spot ?? null),
    ),
})

export const stepsApi = { walk, partnerStep, stepsInside }
