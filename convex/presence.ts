import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { internalQuery, query } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { forgetBedtime, sendToBedAt } from './lib/bedtime'
import { requireUser, requireUserId } from './lib/access'
import { CHECK_IN_LASTS_MS } from './lib/checkIn'
import type { Resident } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { patchPlayer } from './lib/players'
import { openRoom, syncRoom } from './lib/rooms'
import { PUT_TO_BED_AFTER_MS } from './lib/sleep'
import { endVisit, sendAllOut } from './lib/visiting'
import {
  partnerStepOf,
  stepOf,
  storeStep,
  updateStoredStep,
} from './lib/coordinates'
import type { Going, Spot } from './lib/coordinates'
import { endOnline, extendVisit, onlineOf, storeOnline } from './lib/online'
import { homeIdOf, playerOf, playersIn, userOf } from './lib/users'
import { goingValidator, spotValidator } from './schema'

const tabValidator = v.union(
  v.literal('open'),
  v.literal('hidden'),
  v.literal('closed'),
)
const OLD_PAGE_CHECK_IN_LASTS_MS = 90_000
const MAX_GESTURE_LENGTH = 20

async function updateLights(ctx: MutationCtx, householdId: Id<'households'>) {
  const household = await ctx.db.get('households', householdId)
  if (!household) return
  const players = await playersIn(ctx, household._id)
  const lit = players.some((player) => player.online)
  if (household.lit !== lit) {
    await ctx.db.patch('households', household._id, { lit })
    await syncRoom(ctx, household._id)
  }
  if (lit) return
  await sendAllOut(ctx, household)
  await pauseClock(ctx, household._id)
}

export async function arrive(
  ctx: MutationCtx,
  userId: Id<'users'>,
  { wasEmpty }: { wasEmpty: boolean },
): Promise<void> {
  const user = await playerOf(ctx, userId)
  const household =
    user?.householdId && (await ctx.db.get('households', user.householdId))
  if (!user || !household?.lit) return
  if (household.building === undefined) {
    await ctx.scheduler.runAfter(0, internal.neighbours.settle, {
      householdId: household._id,
    })
  }
  const copy = household.players?.[userId]?.shiftEndsAt
  if (user.shift && copy !== user.shift.endsAt)
    await patchPlayer(ctx, userId, { shiftEndsAt: user.shift.endsAt })
  await runClock(ctx, household)
  await awaitEvent(ctx, household, wasEmpty)
}

async function checkOutAt(ctx: MutationCtx, who: Resident, at: number) {
  await storeOnline(ctx, who, { endsAt: at, nextCheckAt: at })
  await ctx.scheduler.runAt(at, internal.presence.checkOut, {
    userId: who.userId,
    at,
  })
}

async function endVisitEarlier(ctx: MutationCtx, who: Resident, at: number) {
  const online = await onlineOf(ctx, who)
  if (!online || online.endsAt <= Math.max(at, Date.now())) return
  if (online.nextCheckAt > at || online.nextCheckAt <= Date.now())
    await checkOutAt(ctx, who, at)
  else await storeOnline(ctx, who, { ...online, endsAt: at })
}

export const checkIn = mutation({
  args: { tab: v.optional(tabValidator) },
  returns: v.number(),
  handler: async (ctx, { tab }) => {
    const now = Date.now()
    const endsAt =
      now + (tab ? CHECK_IN_LASTS_MS[tab] : OLD_PAGE_CHECK_IN_LASTS_MS)
    const userId = await requireUserId(ctx)
    const householdId = await homeIdOf(ctx, userId)
    if (tab === 'hidden' || tab === 'closed') {
      if (householdId)
        await endVisitEarlier(ctx, { userId, householdId }, endsAt)
      return now
    }
    if (!householdId) throw new ConvexError('You do not live in a house yet.')
    const who = { userId, householdId }
    if (await extendVisit(ctx, who, endsAt)) return now
    const online = await onlineOf(ctx, who)
    const household = await ctx.db.get('households', householdId)
    await syncRoom(ctx, householdId)
    if (online && online.nextCheckAt > now)
      await storeOnline(ctx, who, { ...online, endsAt })
    else await checkOutAt(ctx, who, endsAt)
    if (online && online.nextCheckAt > now) return now
    await forgetBedtime(ctx, who)
    await updateLights(ctx, householdId)
    await arrive(ctx, userId, { wasEmpty: !household?.lit })
    return now
  },
})

export const checkOut = internalMutation({
  args: { userId: v.id('users'), at: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { userId, at }) => {
    const householdId = await homeIdOf(ctx, userId)
    if (!householdId) return null
    const who = { userId, householdId }
    const online = await onlineOf(ctx, who)
    if (!online || online.nextCheckAt !== at) return null
    if (online.endsAt > Date.now()) {
      await checkOutAt(ctx, who, online.endsAt)
      return null
    }
    await endOnline(ctx, who)
    await endVisit(ctx, userId, householdId)
    await updateLights(ctx, householdId)
    await sendToBedAt(ctx, who, online.endsAt + PUT_TO_BED_AFTER_MS)
    return null
  },
})

async function step(ctx: MutationCtx, spot: Spot, going?: Going) {
  if (spot.gesture && spot.gesture.id.length > MAX_GESTURE_LENGTH)
    throw new ConvexError('Nobody can move like that.')
  if (await updateStoredStep(ctx, await requireUserId(ctx), spot, going)) return
  const user = await requireUser(ctx)
  if (!user.householdId)
    throw new ConvexError('You do not live in a house yet.')
  await storeStep(ctx, user._id, spot, going)
  await openRoom(ctx, user.householdId)
}

export const walked = mutation({
  args: {
    samples: v.array(v.object({ t: v.number(), v: spotValidator })),
    duration: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { samples }) => {
    const last = samples.at(-1)
    if (last) await step(ctx, last.v)
    return null
  },
})

export const walk = mutation({
  args: { spot: spotValidator, going: v.optional(goingValidator) },
  returns: v.null(),
  handler: async (ctx, { spot, going }) => {
    await step(ctx, spot, going)
    return null
  },
})

async function partnerOf(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  return user ? await partnerStepOf(ctx, user._id, user.householdId) : null
}

export const partnerStep = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      userId: v.id('users'),
      spot: spotValidator,
      going: v.union(v.null(), goingValidator),
    }),
  ),
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    return other?.step ? { userId: other.userId, ...other.step } : null
  },
})

export const partnerSteps = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      userId: v.id('users'),
      batches: v.array(
        v.object({
          _id: v.string(),
          _creationTime: v.number(),
          seq: v.number(),
          start: v.number(),
          end: v.number(),
          samples: v.array(v.object({ t: v.number(), v: spotValidator })),
        }),
      ),
      spot: v.union(v.null(), spotValidator),
    }),
  ),
  handler: async (ctx) => {
    const partner = await partnerOf(ctx)
    if (!partner) return null
    const spot = partner.step?.spot ?? null
    return { userId: partner.userId, batches: [], spot }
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

export const partner = query({
  args: {},
  returns: v.union(v.null(), spotValidator),
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    return other?.step?.spot ?? null
  },
})
