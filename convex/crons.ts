import { cronJobs } from 'convex/server'
import { v } from 'convex/values'
import { components, internal } from './_generated/api'
import { internalMutation } from './_generated/server'

const KEPT_MS = 7 * 24 * 60 * 60 * 1_000

export const forgetSentEmails = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const args = { olderThan: KEPT_MS }
    await ctx.runMutation(components.resend.lib.cleanupOldEmails, args)
    await ctx.runMutation(components.resend.lib.cleanupAbandonedEmails, args)
    return null
  },
})

const crons = cronJobs()
crons.interval(
  'forget sent emails',
  { hours: 24 },
  internal.crons.forgetSentEmails,
)

export default crons
