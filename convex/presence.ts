import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { pauseClock, runClock } from './clock'
import { awaitEvent } from './events'
import { forgetBedtime, sendToBedAt } from './lib/bedtime'
import { requireUserId } from './lib/access'
import { CHECK_IN_LASTS_MS } from './lib/checkIn'
import type { Resident } from './lib/features'
import { internalMutation, mutation, query } from './lib/functions'
import { patchPlayer } from './lib/players'
import { syncRoom } from './lib/rooms'
import { PUT_TO_BED_AFTER_MS } from './lib/sleep'
import { endVisit, sendAllOut } from './lib/visiting'
import {
  endOnline,
  extendVisit,
  onlineOf,
  stayUntil,
  storeOnline,
} from './lib/online'
import { homeIdOf, playerOf, playersIn } from './lib/users'
import { spotValidator } from './lib/spot'
import { getHousehold, patchHousehold } from './lib/household'
import { partnerOf, step } from './steps'

export { partnerStep, walk } from './steps'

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
  if (household.lit !== lit) {
    await patchHousehold(ctx, household, { lit })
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
    user?.householdId &&
    (await getHousehold(ctx, user.householdId, 'players', 'clock'))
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

async function endVisitEarlier(ctx: MutationCtx, who: Resident, at: number) {
  const online = await onlineOf(ctx, who)
  if (!online || online.endsAt <= Math.max(at, Date.now())) return
  if (online.nextCheckAt > at || online.nextCheckAt <= Date.now())
    await stayUntil(ctx, who, at)
  else await storeOnline(ctx, who, { ...online, endsAt: at })
}

export const checkIn = mutation({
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
    const household = await getHousehold(ctx, householdId)
    await syncRoom(ctx, householdId)
    if (online && online.nextCheckAt > now)
      await storeOnline(ctx, who, { ...online, endsAt })
    else await stayUntil(ctx, who, endsAt)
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
      await stayUntil(ctx, who, online.endsAt)
      return null
    }
    await endOnline(ctx, who)
    await endVisit(ctx, userId, householdId)
    await updateLights(ctx, householdId)
    await sendToBedAt(ctx, who, online.endsAt + PUT_TO_BED_AFTER_MS)
    return null
  },
})

export const walked = mutation({
  args: {
    samples: v.array(v.object({ t: v.number(), v: spotValidator })),
    duration: v.number(),
  },
  handler: async (ctx, { samples }) => {
    const last = samples.at(-1)
    if (last) await step(ctx, last.v)
    return null
  },
})

export const partnerSteps = query({
  args: {},
  handler: async (ctx) => {
    const partner = await partnerOf(ctx)
    if (!partner) return null
    const spot = partner.step?.spot ?? null
    return { userId: partner.userId, batches: [], spot }
  },
})

export const partner = query({
  args: {},
  handler: async (ctx) => {
    const other = await partnerOf(ctx)
    return other?.step?.spot ?? null
  },
})
