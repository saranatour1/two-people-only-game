import { getAuthUserId } from '@convex-dev/auth/server'
import { createFunctionHandle } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { components } from '../_generated/api'
import { requireUserId } from '../lib/access'
import { linkTo, sender } from '../lib/email'
import { internalMutation, mutation, query } from '../lib/functions'
import { refusePassword } from '../lib/password'

const RETRY_AFTER_MS = 30_000
const RETRIES = 5

const canSend = query({
  args: {},
  handler: async () => sender() !== null,
})

const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    if (!userId) return null
    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    )
    const canSend = sender() !== null
    const user = await ctx.db.get('users', userId)
    return {
      canSend,
      email,
      asks: canSend && !email && user !== null && !user.skippedEmail,
    }
  },
})

const skip = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    await ctx.db.patch('users', userId, { skippedEmail: true })
    return null
  },
})

export const sendSignInLink = internalMutation({
  args: {
    options: v.object({
      apiKey: v.string(),
      testMode: v.boolean(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
    }),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    text: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, message): Promise<string> => {
    if (!sender()) throw new ConvexError('The game cannot send emails yet.')
    const player = await ctx.runMutation(
      components.authEmail.verifiedEmails.lookupEmail,
      { email: message.to[0] },
    )
    if (!player.success) return 'not sent'
    return await ctx.runMutation(components.resend.lib.sendEmail, message)
  },
})

const sendLink = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }) => {
    const userId = await requireUserId(ctx)
    const refused = await refusePassword(ctx, userId, password)
    if (refused) return refused
    const from = sender()
    if (!from) throw new ConvexError('The game cannot send emails yet.')
    const confirmed = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    )
    if (confirmed) throw new ConvexError('You have confirmed an email already.')
    const started = await ctx.runMutation(
      components.authEmail.challenge.addEmail._internal_dangerous_start,
      {
        userId,
        email,
        url: linkTo('confirm-email'),
        emailSender: {
          kind: 'resend',
          sendEmailHandle: await createFunctionHandle(
            components.resend.lib.sendEmail,
          ),
          initialBackoffMs: RETRY_AFTER_MS,
          retryAttempts: RETRIES,
          ...from,
        },
      },
    )
    if (started.success)
      return { status: 'sent' as const, browserSecret: started.browserSecret }
    const { userError } = started
    switch (userError.error) {
      case 'INVALID_EMAIL':
        return { status: 'invalid' as const }
      case 'EMAIL_TAKEN':
        return { status: 'taken' as const }
      case 'RATE_LIMITED':
        return { status: 'wait' as const, forMs: userError.retryAfterMs }
    }
  },
})

const confirm = mutation({
  args: { emailCode: v.string(), browserSecret: v.string() },
  handler: async (ctx, link) => {
    const userId = await requireUserId(ctx)
    const confirmed = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    )
    if (confirmed) return 'confirmed' as const
    const result = await ctx.runMutation(
      components.authEmail.challenge.addEmail.complete,
      { userId, ...link },
    )
    if (result.success) return 'confirmed' as const
    switch (result.userError.error) {
      case 'INVALID_CHALLENGE':
        return 'expired' as const
      case 'INCORRECT_CODE':
        return 'older-link' as const
      case 'EMAIL_TAKEN':
        return 'taken' as const
      case 'WRONG_USER':
        return 'other-player' as const
    }
  },
})

export const emailApi = { canSend, mine, skip, sendLink, confirm }
