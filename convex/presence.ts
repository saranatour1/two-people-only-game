import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { internalQuery, query } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { requireUser, requireUserId } from './lib/access'
import { CHECK_IN_LASTS_MS } from './lib/checkIn'
import { internalMutation, mutation } from './lib/functions'
import { patchPlayer } from './lib/players'
import { usersIn } from './lib/residents'
import { PUT_TO_BED_AFTER_MS } from './lib/sleep'
import { endVisit, sendAllOut } from './lib/visiting'
import {
  endVisitEarlier,
  noteNextLook,
  updateStoredSpot,
  storeAddress,
  storeSpot,
  storeVisit,
  seenUntilOf,
  stepOf,
  extendVisit,
  visitOf,
} from './lib/whereabouts'
import { goingValidator, spotValidator } from './schema'

const tabValidator = v.union(
  v.literal('open'),
  v.literal('hidden'),
  v.literal('closed'),
)
const OLD_PAGE_CHECK_IN_LASTS_MS = 90_000
const MAX_GESTURE_LENGTH = 20

type Spot = Infer<typeof spotValidator>
type Going = Infer<typeof goingValidator>

async function updateLights(ctx: MutationCtx, user: Doc<'users'>) {
  if (!user.householdId) return
  const household = await ctx.db.get('households', user.householdId)
  if (!household) return
  const players = await usersIn(ctx, household._id)
  const lit = players.some((player) => player.online)
  if (household.lit !== lit)
    await ctx.db.patch('households', household._id, { lit })
  if (lit) return
  await sendAllOut(ctx, household)
  await pauseClock(ctx, household._id)
}

export async function arrive(
  ctx: MutationCtx,
  userId: Id<'users'>,
  { wasEmpty }: { wasEmpty: boolean },
): Promise<void> {
  const user = await ctx.db.get('users', userId)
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
    const { isFirst } = await storeVisit(ctx, user, seenUntil)
    const household = await ctx.db.get('households', user.householdId)
    if (household) await storeAddress(ctx, user._id, household)
    if (user.online && !isFirst) return Date.now()
    if (!user.online) {
      await ctx.db.patch('users', user._id, { online: true })
      await updateLights(ctx, user)
      await scheduleCheckOut(ctx, user._id, seenUntil)
    }
    await arrive(ctx, user._id, { wasEmpty: isFirst || !household?.lit })
    return Date.now()
  },
})

export const checkOut = internalMutation({
  args: { userId: v.id('users'), at: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { userId, at }) => {
    const visit = await visitOf(ctx, userId)
    if (visit?.looksAt !== at) return null
    const again = visit?.seenUntil ?? 0
    if (again > Date.now()) {
      await scheduleCheckOut(ctx, userId, again)
      return null
    }
    const user = await ctx.db.get('users', userId)
    if (!user?.online) return null
    const seenUntil = (await seenUntilOf(ctx, user)) ?? Date.now()
    await ctx.db.patch('users', userId, { online: false })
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
  if (await updateStoredSpot(ctx, await requireUserId(ctx), spot, going)) return
  const user = await requireUser(ctx)
  if (!user.householdId)
    throw new ConvexError('You do not live in a house yet.')
  await storeSpot(ctx, user, spot, going)
  const household = await ctx.db.get('households', user.householdId)
  if (household) await storeAddress(ctx, user._id, household)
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
  const user = userId && (await ctx.db.get('users', userId))
  if (!user || !user.householdId) return null
  const players = await usersIn(ctx, user.householdId)
  return players.find(({ _id }) => _id !== userId) ?? null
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
    const step = other && (await stepOf(ctx, other._id))
    return step ? { userId: other._id, ...step } : null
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
    const spot = (await stepOf(ctx, partner._id))?.spot ?? null
    return { userId: partner._id, batches: [], spot }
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
    return (other && (await stepOf(ctx, other._id)))?.spot ?? null
  },
})
