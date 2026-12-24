import { v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { doingOf } from './lib/doing'
import { RETRY_WHEN_NOBODY_IS_UP_MS, nextEventTime } from './lib/events'
import { oneEvent } from './lib/features'
import { internalMutation } from './lib/functions'
import { usersIn } from './lib/residents'

/** Lets one feature do something to a player. */
export const happen = internalMutation({
  args: { userId: v.id('users'), householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, who) => {
    await oneEvent(ctx, who)
    return null
  },
})

/**
 * Sets the time of the next event. One that was set before finds that its time
 * is no longer the one in the flat, and does nothing.
 */
async function scheduleEvent(ctx: MutationCtx, householdId: Id<'households'>) {
  const at = nextEventTime(Date.now(), Math.random())
  await ctx.db.patch('households', householdId, { nextEventAt: at })
  await ctx.scheduler.runAt(at, internal.events.due, { householdId, at })
}

/**
 * Called when a player arrives. A new flat, and one that nobody was playing in,
 * get a few quiet minutes first. Otherwise the next event is on its way.
 */
export async function awaitEvent(
  ctx: MutationCtx,
  { _id, nextEventAt }: Pick<Doc<'households'>, '_id' | 'nextEventAt'>,
  wasEmpty: boolean,
): Promise<void> {
  if (wasEmpty || nextEventAt === undefined) await scheduleEvent(ctx, _id)
}

/** It is time for an event. A flat where nobody plays runs nothing. */
export const due = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await ctx.db.get('households', householdId)
    if (household?.nextEventAt !== at) return null
    const here = (await usersIn(ctx, householdId)).filter((one) => one.online)
    // Whoever comes back starts it again.
    if (here.length === 0) return null
    const now = Date.now()
    const free = here.filter(
      (one) => doingOf(one, household, now).state === 'free',
    )
    if (free.length === 0) {
      await ctx.scheduler.runAfter(
        RETRY_WHEN_NOBODY_IS_UP_MS,
        internal.events.due,
        {
          householdId,
          at,
        },
      )
      return null
    }
    await scheduleEvent(ctx, householdId)
    try {
      // On its own, so that a broken event is undone and the next one still comes.
      await ctx.runMutation(internal.events.happen, {
        userId: free[Math.floor(Math.random() * free.length)]._id,
        householdId,
      })
    } catch (error) {
      console.error('An event went wrong', error)
    }
    return null
  },
})
