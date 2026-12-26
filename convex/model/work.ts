import { ConvexError, v } from 'convex/values'
import { requireHousehold } from '../lib/access'
import { mutation } from '../lib/functions'
import { TIP, momentOfAnswer } from '../lib/moments'
import { storeShift } from '../lib/users'
import { patchHousehold } from '../lib/household'

const answer = mutation({
  args: { number: v.number(), choice: v.union(v.literal(0), v.literal(1)) },
  handler: async (ctx, { number, choice }) => {
    const { user, household } = await requireHousehold(ctx)
    const { shift } = user
    const now = shift && momentOfAnswer(shift, Date.now())
    if (!now || now.number !== number) throw new ConvexError('That has passed.')
    await storeShift(ctx, user._id, { ...shift, answered: number })
    if (choice !== now.moment.right) return 0
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + TIP,
    }))
    return TIP
  },
})

export const workApi = { answer }
