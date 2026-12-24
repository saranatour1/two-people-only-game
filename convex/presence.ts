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
import { internalMutation, mutation } from './lib/functions'
import { patchPlayer } from './lib/players'
import { usersIn } from './lib/residents'
import { BEDTIME_MS } from './lib/sleep'
import { endVisit, sendAllOut } from './lib/visiting'
import {
  moveOn,
  putHome,
  putSpot,
  putVisit,
  seenUntilOf,
  stepOf,
  stay,
  visitOf,
} from './lib/whereabouts'
import { goingValidator, spotValidator } from './schema'

/**
 * Two missed check-ins and a player counts as gone. The client sends one every
 * 40 s, and browsers let a tab in the background send one a minute. No multiple
 * of either, or every `checkOut` runs into the check-in of the same moment.
 */
export const AWAY_AFTER_MS = 90_000
const MAX_GESTURE_LENGTH = 20

type Spot = Infer<typeof spotValidator>
type Going = Infer<typeof goingValidator>

/** Lights in the windows follow whether anyone in the flat is playing. So does time. */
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

/**
 * Whatever a flat needs once when a player turns up in it: an address, the
 * clock, the next event. Nothing, as long as nobody is playing there.
 */
export async function arrive(
  ctx: MutationCtx,
  userId: Id<'users'>,
  { wasEmpty }: { wasEmpty: boolean },
): Promise<void> {
  const user = await ctx.db.get('users', userId)
  const household =
    user?.householdId && (await ctx.db.get('households', user.householdId))
  if (!user || !household?.lit) return
  // A new flat gets its address here and not when it is made, or it would get two
  // at once. Scheduled, because many new flats compete for the same address and
  // the same end of the ranking, and scheduled work is retried.
  if (household.building === undefined) {
    await ctx.scheduler.runAfter(0, internal.neighbours.settle, {
      householdId: household._id,
    })
  }
  // A shift from before flats kept a copy of its end.
  const copy = household.players?.[userId]?.shiftEndsAt
  if (user.shift && copy !== user.shift.endsAt)
    await patchPlayer(ctx, userId, { shiftEndsAt: user.shift.endsAt })
  await runClock(ctx, household)
  await awaitEvent(ctx, household, wasEmpty)
}

/**
 * Says that a player is still here. Between the first one and the last one it
 * reads and writes one row, which nobody else writes, so that it never runs into
 * what happens to the player or in the flat meanwhile.
 */
export const checkIn = mutation({
  args: {},
  // The server's time, for browsers whose clock is wrong.
  returns: v.number(),
  handler: async (ctx) => {
    const seenUntil = Date.now() + AWAY_AFTER_MS
    if (await stay(ctx, await requireUserId(ctx), seenUntil)) return Date.now()
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const { isFirst } = await putVisit(ctx, user, seenUntil)
    const household = await ctx.db.get('households', user.householdId)
    if (household) await putHome(ctx, user._id, household)
    if (user.online && !isFirst) return Date.now()
    if (!user.online) {
      await ctx.db.patch('users', user._id, { online: true })
      await updateLights(ctx, user)
      await ctx.scheduler.runAt(seenUntil, internal.presence.checkOut, {
        userId: user._id,
      })
    }
    await arrive(ctx, user._id, { wasEmpty: isFirst || !household?.lit })
    return Date.now()
  },
})

/** Runs once per visit, and again later for as long as check-ins keep coming. */
export const checkOut = internalMutation({
  args: { userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const again = (await visitOf(ctx, userId)) ?? 0
    if (again > Date.now()) {
      await ctx.scheduler.runAt(again, internal.presence.checkOut, { userId })
      return null
    }
    const user = await ctx.db.get('users', userId)
    if (!user?.online) return null
    const seenUntil = (await seenUntilOf(ctx, user)) ?? Date.now()
    await ctx.db.patch('users', userId, { online: false })
    if (user.householdId) await endVisit(ctx, userId, user.householdId)
    await updateLights(ctx, user)
    await ctx.scheduler.runAt(
      seenUntil - AWAY_AFTER_MS + BEDTIME_MS,
      internal.sleep.bedtime,
      { userId, seenUntil },
    )
    return null
  },
})

/**
 * Notes where the caller is. Asks who they are and where they live only for the
 * first step in a flat, because the row for it goes when they move out.
 */
async function step(ctx: MutationCtx, spot: Spot, going?: Going) {
  if (spot.gesture && spot.gesture.id.length > MAX_GESTURE_LENGTH)
    throw new ConvexError('Nobody can move like that.')
  if (await moveOn(ctx, await requireUserId(ctx), spot, going)) return
  const user = await requireUser(ctx)
  if (!user.householdId)
    throw new ConvexError('You do not live in a house yet.')
  await putSpot(ctx, user, spot, going)
  const household = await ctx.db.get('households', user.householdId)
  if (household) await putHome(ctx, user._id, household)
}

/** For pages from before `walk` said which way, which send every step. */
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

/**
 * Where a player is, and which way they go on. Whoever watches walks them on
 * from there, so this is only sent when they turn, stop, start or do something.
 * It writes one row and nothing else. See `src/game/steps.ts`.
 */
export const walk = mutation({
  args: { spot: spotValidator, going: v.optional(goingValidator) },
  returns: v.null(),
  handler: async (ctx, { spot, going }) => {
    await step(ctx, spot, going)
    return null
  },
})

/** The other person in the caller's flat. */
async function partnerOf(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await ctx.db.get('users', userId))
  if (!user || !user.householdId) return null
  const players = await usersIn(ctx, user.householdId)
  return players.find(({ _id }) => _id !== userId) ?? null
}

/**
 * Where the other person in your flat is and which way they go. The only query
 * that runs with their steps, and once for each `walk`.
 */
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
    // Never the caller's own row, or this would run with every step they take.
    const step = other && (await stepOf(ctx, other._id))
    return step ? { userId: other._id, ...step } : null
  },
})

/** The same for pages from before `partnerStep`, which ease to the last place. */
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
      // Where they stand, when they have not moved for a while.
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

/** Where players are, for `seenFromAfar` in lib/whereabouts.ts. */
export const spots = internalQuery({
  args: { userIds: v.array(v.id('users')) },
  returns: v.array(v.union(v.null(), spotValidator)),
  handler: async (ctx, { userIds }) =>
    await Promise.all(
      userIds.map(async (id) => (await stepOf(ctx, id))?.spot ?? null),
    ),
})

/** Only where they are, for pages from before `partnerSteps`. */
export const partner = query({
  args: {},
  returns: v.union(v.null(), spotValidator),
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    return (other && (await stepOf(ctx, other._id)))?.spot ?? null
  },
})
