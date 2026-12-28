import { v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { alarmsOf, isStillPlanned, setAlarm } from '../lib/alarms'
import { doingOf } from '../lib/doing'
import { LOOK_AGAIN_MS, nextEventTime, timeSomebodyIsFree } from '../lib/events'
import { oneEvent } from '../lib/features'
import { internalMutation } from '../lib/functions'
import { playersIn } from '../lib/users'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

export const happen = internalMutation({
  args: { userId: v.id('users'), householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, who) => {
    await oneEvent(ctx, who)
    return null
  },
})

async function lookAt(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  at: number,
  endsAt: number,
) {
  const job = await ctx.scheduler.runAt(endsAt, internal.model.events.due, {
    householdId,
    at,
  })
  await setAlarm(ctx, householdId, 'event', { endsAt, job })
}

async function scheduleEvent(ctx: MutationCtx, householdId: Id<'households'>) {
  const at = nextEventTime(Date.now(), Math.random())
  await patchHousehold(ctx, { _id: householdId }, { nextEventAt: at })
  await lookAt(ctx, householdId, at, at)
}

export async function catchUpOnEvent(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  const now = Date.now()
  const nextEventAt = (await getHousehold(ctx, householdId))?.nextEventAt
  if (nextEventAt === undefined || nextEventAt > now) return
  const soon = Math.ceil(now + Math.random() * LOOK_AGAIN_MS.soon)
  const alarm = (await alarmsOf(ctx, householdId)).find(
    ({ name }) => name === 'event',
  )
  if (alarm && isStillPlanned(alarm, soon))
    await lookAt(ctx, householdId, nextEventAt, soon)
}

export async function awaitEvent(
  ctx: MutationCtx,
  { _id, nextEventAt }: Pick<Household, '_id' | 'nextEventAt'>,
  wasEmpty: boolean,
): Promise<void> {
  if (wasEmpty || nextEventAt === undefined) await scheduleEvent(ctx, _id)
  else await catchUpOnEvent(ctx, _id)
}

export const due = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await getHousehold(ctx, householdId, 'players')
    if (household?.nextEventAt !== at) return null
    const here = (await playersIn(ctx, householdId)).filter((one) => one.online)
    if (here.length === 0) return null
    const now = Date.now()
    const busy = here.map((one) => doingOf(one, household, now))
    const free = here.filter((_, index) => busy[index].state === 'free')
    if (free.length === 0) {
      const endsAt = timeSomebodyIsFree(busy, now, Math.random())
      await lookAt(ctx, householdId, at, endsAt)
      return null
    }
    await scheduleEvent(ctx, householdId)
    try {
      await ctx.runMutation(internal.model.events.happen, {
        userId: free[Math.floor(Math.random() * free.length)]._id,
        householdId,
      })
    } catch (error) {
      console.error('An event went wrong', error)
    }
    return null
  },
})
