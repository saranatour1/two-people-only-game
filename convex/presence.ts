import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { maybeEvent } from './events'
import { requireHousehold, requireUser } from './lib/access'
import { patchPlayer } from './lib/players'
import { usersIn } from './lib/residents'
import { BEDTIME_MS } from './lib/sleep'
import {
  patchWhereabouts,
  playerWithWhereabouts,
  whereaboutsOf,
} from './lib/whereabouts'
import { spotValidator } from './schema'

/** Two missed check-ins and a player counts as gone. The client sends one every 25 s. */
export const AWAY_AFTER_MS = 60_000
const MAX_GESTURE_LENGTH = 20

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

export const checkIn = mutation({
  args: {},
  // The server's time, for browsers whose clock is wrong.
  returns: v.number(),
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    const seenUntil = Date.now() + AWAY_AFTER_MS
    await patchWhereabouts(ctx, user, { seenUntil })
    // Flats from before there were buildings get an address too.
    if (household.building === undefined) {
      await ctx.scheduler.runAfter(0, internal.neighbours.settle, {
        householdId: household._id,
      })
    }
    if (!user.online) {
      await ctx.db.patch('users', user._id, { online: true })
      await updateLights(ctx, user)
      await ctx.scheduler.runAt(seenUntil, internal.presence.checkOut, {
        userId: user._id,
      })
    }
    // A shift from before flats kept a copy of its end.
    const copy = household.players?.[user._id]?.shiftEndsAt
    if (user.shift && copy !== user.shift.endsAt)
      await patchPlayer(ctx, user._id, { shiftEndsAt: user.shift.endsAt })
    await runClock(ctx, household)
    await maybeEvent(ctx, user, household)
    return Date.now()
  },
})

/** Runs once per visit, and again later for as long as check-ins keep coming. */
export const checkOut = internalMutation({
  args: { userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const user = await playerWithWhereabouts(ctx, userId)
    if (!user?.online) return null
    if ((user.seenUntil ?? 0) > Date.now()) {
      await ctx.scheduler.runAt(user.seenUntil!, internal.presence.checkOut, {
        userId,
      })
      return null
    }
    await ctx.db.patch('users', userId, { online: false })
    await updateLights(ctx, user)
    const seenUntil = user.seenUntil ?? Date.now()
    await ctx.scheduler.runAt(
      seenUntil - AWAY_AFTER_MS + BEDTIME_MS,
      internal.sleep.bedtime,
      { userId, seenUntil },
    )
    return null
  },
})

/**
 * Sent a few times a second while somebody can see a player move, about once a
 * second when nobody can, and never while they stand still.
 */
export const walk = mutation({
  args: { spot: spotValidator },
  returns: v.null(),
  handler: async (ctx, { spot }) => {
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    if (spot.gesture && spot.gesture.id.length > MAX_GESTURE_LENGTH)
      throw new ConvexError('Nobody can move like that.')
    await patchWhereabouts(ctx, user, { spot })
    return null
  },
})

/** Where the other person in your flat is. The only query that runs with their steps. */
export const partner = query({
  args: {},
  returns: v.union(v.null(), spotValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    if (!user || !user.householdId) return null
    const other = (await usersIn(ctx, user.householdId)).find(
      ({ _id }) => _id !== userId,
    )
    if (!other) return null
    // Never the caller's own row, or this would run with every step they take.
    return (await whereaboutsOf(ctx, other._id))?.spot ?? null
  },
})
