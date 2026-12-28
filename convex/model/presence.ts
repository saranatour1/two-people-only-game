import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { forgetBedtime, sendToBedAt } from '../lib/bedtime'
import { requireUserId } from '../lib/access'
import { CHECK_IN_LASTS_MS } from '../lib/checkIn'
import type { Resident } from '../lib/features'
import { internalMutation, mutation, query } from '../lib/functions'
import { feed } from '../lib/players'
import { patchRoom } from '../lib/rooms'
import { PUT_TO_BED_AFTER_MS } from '../lib/sleep'
import { endVisit, sendAllOut } from '../lib/visiting'
import {
  endOnline,
  extendVisit,
  onlineOf,
  onlineRow,
  stayUntil,
  storeOnline,
} from '../lib/online'
import { homeIdOf, playerOf, playersIn } from '../lib/users'
import { getHousehold, roomOf } from '../lib/household'

const tabValidator = v.union(
  v.literal('open'),
  v.literal('hidden'),
  v.literal('closed'),
)
const OLD_PAGE_CHECK_IN_LASTS_MS = 90_000

async function updateLights(ctx: MutationCtx, householdId: Id<'households'>) {
  const household = await getHousehold(ctx, householdId, 'visits')
  if (!household) return
  const players = await playersIn(ctx, household._id)
  const lit = players.some((player) => player.online)
  await patchRoom(ctx, household._id, { lit })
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
    user?.householdId &&
    (await getHousehold(ctx, user.householdId, 'players', 'clock', 'room'))
  if (!user || !household?.room.lit) return
  if (household.room.building === undefined) {
    await ctx.scheduler.runAfter(0, internal.model.neighbours.settle, {
      householdId: household._id,
    })
  }
  if (!household.players?.[userId]?.food) await feed(ctx, userId, 0)
  await runClock(ctx, household)
  await awaitEvent(ctx, household, wasEmpty)
}

async function endVisitEarlier(ctx: MutationCtx, who: Resident, at: number) {
  const online = await onlineOf(ctx, who)
  if (!online || online.endsAt <= Math.max(at, Date.now())) return
  if (online.nextCheckAt > at || online.nextCheckAt <= Date.now())
    await stayUntil(ctx, who, at)
  else await storeOnline(ctx, who, { ...online, endsAt: at })
}

const onlineUntil = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const householdId = userId && (await homeIdOf(ctx, userId))
    if (!householdId) return null
    return (await onlineRow(ctx, { userId, householdId }))?.endsAt ?? null
  },
})

const checkIn = mutation({
  args: { tab: v.optional(tabValidator) },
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
    const room = await roomOf(ctx, householdId)
    if (online && online.nextCheckAt > now)
      await storeOnline(ctx, who, { ...online, endsAt })
    else await stayUntil(ctx, who, endsAt)
    if (online && online.nextCheckAt > now) return now
    await forgetBedtime(ctx, who)
    await updateLights(ctx, householdId)
    await arrive(ctx, userId, { wasEmpty: !room?.lit })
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
      await stayUntil(ctx, who, online.endsAt)
      return null
    }
    await endOnline(ctx, who)
    await endVisit(ctx, userId)
    await updateLights(ctx, householdId)
    await sendToBedAt(ctx, who, online.endsAt + PUT_TO_BED_AFTER_MS)
    return null
  },
})

export const presenceApi = { checkIn, onlineUntil }
