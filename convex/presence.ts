import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { internalQuery, query } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { requireUser, requireUserId } from './lib/access'
import { CHECK_IN_LASTS_MS } from './lib/checkIn'
import { internalMutation, mutation } from './lib/functions'
import { patchPlayer } from './lib/players'
import { openRoom, syncRoom } from './lib/rooms'
import { PUT_TO_BED_AFTER_MS } from './lib/sleep'
import { endVisit, sendAllOut } from './lib/visiting'
import {
  endVisitEarlier,
  extendVisit,
  isOnline,
  looksLater,
  noteNextLook,
  partnerStepOf,
  presenceOf,
  stepOf,
  setOnline,
  storeSession,
  storeStep,
  updateStoredStep,
} from './lib/sessions'
import type { Going, Spot } from './lib/sessions'
import { playerOf, playersIn, userOf } from './lib/users'
import type { User } from './lib/users'
import { goingValidator, spotValidator } from './schema'

const tabValidator = v.union(
  v.literal('open'),
  v.literal('hidden'),
  v.literal('closed'),
)
const OLD_PAGE_CHECK_IN_LASTS_MS = 90_000
const MAX_GESTURE_LENGTH = 20

async function updateLights(ctx: MutationCtx, user: User) {
  if (!user.householdId) return
  const household = await ctx.db.get('households', user.householdId)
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

async function scheduleCheckOut(
  ctx: MutationCtx,
  userId: Id<'users'>,
  at: number,
) {
  await noteNextLook(ctx, userId, at)
  await ctx.scheduler.runAt(at, internal.presence.checkOut, { userId, at })
}

export const checkIn = mutation({
  args: { tab: v.optional(tabValidator) },
  returns: v.number(),
  handler: async (ctx, { tab }) => {
    const seenUntil =
      Date.now() + (tab ? CHECK_IN_LASTS_MS[tab] : OLD_PAGE_CHECK_IN_LASTS_MS)
    const userId = await requireUserId(ctx)
    if (tab === 'hidden' || tab === 'closed') {
      if (await endVisitEarlier(ctx, userId, seenUntil))
        await scheduleCheckOut(ctx, userId, seenUntil)
      return Date.now()
    }
    if (await extendVisit(ctx, userId, seenUntil)) return Date.now()
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const online = await isOnline(ctx, userId)
    const before = await presenceOf(ctx, userId)
    const isFirst = before.seenUntil === undefined
    const household = await ctx.db.get('households', user.householdId)
    await storeSession(ctx, userId, { seenUntil })
    await syncRoom(ctx, user.householdId)
    if (!online || !looksLater(before.looksAt))
      await scheduleCheckOut(ctx, userId, seenUntil)
    if (online && !isFirst) return Date.now()
    if (!online) {
      await setOnline(ctx, userId, true)
      await updateLights(ctx, user)
    }
    await arrive(ctx, user._id, { wasEmpty: isFirst || !household?.lit })
    return Date.now()
  },
})

export const checkOut = internalMutation({
  args: { userId: v.id('users'), at: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { userId, at }) => {
    const { looksAt, seenUntil = Date.now() } = await presenceOf(ctx, userId)
    if (looksAt !== at) return null
    if (seenUntil > Date.now()) {
      await scheduleCheckOut(ctx, userId, seenUntil)
      return null
    }
    const user = await playerOf(ctx, userId)
    if (!user?.online) return null
    await setOnline(ctx, userId, false)
    if (user.householdId) await endVisit(ctx, userId, user.householdId)
    await updateLights(ctx, user)
    await ctx.scheduler.runAt(
      seenUntil + PUT_TO_BED_AFTER_MS,
      internal.sleep.bedtime,
      {
        userId,
        seenUntil,
      },
    )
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
