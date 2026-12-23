import { getAuthUserId } from '@convex-dev/auth/server'
import { BatchedReplay } from '@convex-dev/batched-replay'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { requireUser } from './lib/access'
import { patchPlayer } from './lib/players'
import { usersIn } from './lib/residents'
import { BEDTIME_MS } from './lib/sleep'
import { putSpot, putVisit, seenUntilOf, spotOf } from './lib/whereabouts'
import { spotValidator } from './schema'

/** Two missed check-ins and a player counts as gone. The client sends one every 25 s. */
export const AWAY_AFTER_MS = 60_000
const MAX_GESTURE_LENGTH = 20
/** The last few batches, so that none is missed when two arrive as one. */
const LATEST_BATCHES = 3

type Spot = Infer<typeof spotValidator>

/**
 * How everybody walks: a room for each flat, a stream for each player. The
 * component asks for a stream per tab, but only one tab of yours is walking,
 * and this way nobody has to watch a list of streams. Old steps go after ten
 * minutes; `whereabouts` keeps where they ended.
 */
const steps = new BatchedReplay<Spot>(components.batchedReplay, {
  retentionMs: 10 * 60_000,
})

/** Lights in the windows follow whether anyone in the flat is playing. So does time. */
async function updateLights(ctx: MutationCtx, user: Doc<'users'>) {
  if (!user.householdId) return
  const household = await ctx.db.get('households', user.householdId)
  if (!household) return
  const players = await usersIn(ctx, household._id)
  const lit = players.some((player) => player.online)
  if (household.lit !== lit)
    await ctx.db.patch('households', household._id, { lit })
  if (!lit) await pauseClock(ctx, household._id)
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
 * touches nothing but the player's own row, so that it never runs into what
 * happens in the flat meanwhile.
 */
export const checkIn = mutation({
  args: {},
  // The server's time, for browsers whose clock is wrong.
  returns: v.number(),
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const seenUntil = Date.now() + AWAY_AFTER_MS
    const { isFirst } = await putVisit(ctx, user, seenUntil)
    if (user.online && !isFirst) return Date.now()
    const household = await ctx.db.get('households', user.householdId)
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
    const user = await ctx.db.get('users', userId)
    if (!user?.online) return null
    const seenUntil = (await seenUntilOf(ctx, user)) ?? Date.now()
    if (seenUntil > Date.now()) {
      await ctx.scheduler.runAt(seenUntil, internal.presence.checkOut, {
        userId,
      })
      return null
    }
    await ctx.db.patch('users', userId, { online: false })
    await updateLights(ctx, user)
    await ctx.scheduler.runAt(
      seenUntil - AWAY_AFTER_MS + BEDTIME_MS,
      internal.sleep.bedtime,
      { userId, seenUntil },
    )
    return null
  },
})

/** The player who moves, if they can move like that. */
async function requireWalker(ctx: MutationCtx, spots: Array<Spot>) {
  const user = await requireUser(ctx)
  if (!user.householdId)
    throw new ConvexError('You do not live in a house yet.')
  if (spots.some(({ gesture }) => gesture && isTooLong(gesture.id)))
    throw new ConvexError('Nobody can move like that.')
  return { user, householdId: user.householdId }
}

const isTooLong = (gesture: string) => gesture.length > MAX_GESTURE_LENGTH

/**
 * The steps of the last moment, with when each was taken. Sent two or three
 * times a second while somebody can see a player move, about once a second when
 * nobody can, and never while they stand still.
 */
export const walked = mutation({
  args: {
    samples: v.array(v.object({ t: v.number(), v: spotValidator })),
    duration: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { samples, duration }) => {
    const { user, householdId } = await requireWalker(
      ctx,
      samples.map((sample) => sample.v),
    )
    await steps.append(ctx, {
      room: householdId,
      stream: user._id,
      samples,
      duration,
    })
    // What the rules and the neighbours go by. The component refuses an empty batch.
    await putSpot(ctx, user, samples.at(-1)!.v)
    return null
  },
})

/**
 * Only where a player is now. Goes ahead of something they do while their steps
 * are still under way. Pages from before `walked` send every step like this.
 */
export const walk = mutation({
  args: { spot: spotValidator },
  returns: v.null(),
  handler: async (ctx, { spot }) => {
    const { user } = await requireWalker(ctx, [spot])
    await putSpot(ctx, user, spot)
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
 * How the other person in your flat just walked, to play back a moment later.
 * The only query that runs with their steps, and once for each batch.
 */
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
    if (!partner?.householdId) return null
    const latest = await steps.latest(ctx, {
      room: partner.householdId,
      stream: partner._id,
      count: LATEST_BATCHES,
    })
    const batches = latest.map(
      ({ _id, _creationTime, seq, start, end, samples }) => ({
        _id,
        _creationTime,
        seq,
        start,
        end,
        samples,
      }),
    )
    // Only then, or this would run twice with every batch.
    const spot = batches.length
      ? null
      : ((await spotOf(ctx, partner._id)) ?? null)
    return { userId: partner._id, batches, spot }
  },
})

/** Where the other person in your flat is, for pages from before `partnerSteps`. */
export const partner = query({
  args: {},
  returns: v.union(v.null(), spotValidator),
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    // Never the caller's own row, or this would run with every step they take.
    return other && ((await spotOf(ctx, other._id)) ?? null)
  },
})
