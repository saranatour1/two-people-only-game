import { ConvexError, v } from 'convex/values'
import { requireHousehold } from './lib/access'
import { mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { TIP, momentOfAnswer } from './lib/moments'

/** Handles what happens at work right now. Returns the tip, which may be nothing. */
export const answer = mutation({
  args: { number: v.number(), choice: v.union(v.literal(0), v.literal(1)) },
  returns: v.number(),
  handler: async (ctx, { number, choice }) => {
    const { user, household } = await requireHousehold(ctx)
    const { shift } = user
    const now = shift && momentOfAnswer(shift, Date.now())
    if (!now || now.number !== number) throw new ConvexError('That has passed.')
    await ctx.db.patch('users', user._id, {
      shift: { ...shift, answered: number },
    })
    if (choice !== now.moment.right) return 0
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + TIP,
    }))
    return TIP
  },
})
