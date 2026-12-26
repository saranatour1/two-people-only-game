import { v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { doingOf } from '../lib/doing'
import { RETRY_WHEN_NOBODY_IS_UP_MS, nextEventTime } from '../lib/events'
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

async function scheduleEvent(ctx: MutationCtx, householdId: Id<'households'>) {
  const at = nextEventTime(Date.now(), Math.random())
  await patchHousehold(ctx, { _id: householdId }, { nextEventAt: at })
  await ctx.scheduler.runAt(at, internal.model.events.due, { householdId, at })
}

export async function awaitEvent(
  ctx: MutationCtx,
  { _id, nextEventAt }: Pick<Household, '_id' | 'nextEventAt'>,
  wasEmpty: boolean,
): Promise<void> {
  if (wasEmpty || nextEventAt === undefined) await scheduleEvent(ctx, _id)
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
    const free = here.filter(
      (one) => doingOf(one, household, now).state === 'free',
    )
    if (free.length === 0) {
      await ctx.scheduler.runAfter(
        RETRY_WHEN_NOBODY_IS_UP_MS,
        internal.model.events.due,
        {
          householdId,
          at,
        },
      )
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
