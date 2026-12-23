import { v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation } from './_generated/server'
import { doingOf } from './lib/doing'
import { eventStep, nextEventTime } from './lib/events'
import { oneEvent } from './lib/features'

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
 * Called with every check-in, so a flat where nobody plays runs nothing. Takes
 * the player and the flat as they were before the check-in.
 */
export async function maybeEvent(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
): Promise<void> {
  const now = Date.now()
  const { nextEventAt } = household
  const step = eventStep({
    nextEventAt,
    wasEmpty: !user.online && !household.lit,
    free: doingOf(user, household, now).state === 'free',
    now,
  })
  if (step === 'wait') return
  // Before the event itself: if both players check in at once, the second one
  // is run again and finds that it is no longer time.
  await ctx.db.patch('households', household._id, {
    nextEventAt: Math.max(nextEventAt ?? 0, nextEventTime(now, Math.random())),
  })
  if (step === 'postpone') return
  try {
    // On its own, so that a broken event is undone and the check-in is not.
    await ctx.runMutation(internal.events.happen, {
      userId: user._id,
      householdId: household._id,
    })
  } catch (error) {
    console.error('An event went wrong', error)
  }
}
