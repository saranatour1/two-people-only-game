import { getAuthUserId } from '@convex-dev/auth/server'
import { createFunctionHandle } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { components } from './_generated/api'
import { env, query } from './_generated/server'
import { requireUserId } from './lib/access'
import { mutation } from './lib/functions'

const GAME = 'Two people, one pet'
const LIVE_SITE = 'https://two-people-only.online'
const RETRY_AFTER_MS = 30_000
const RETRIES = 5

const sender = () =>
  env.RESEND_API_KEY && env.SENDER_EMAIL
    ? { apiKey: env.RESEND_API_KEY, from: `${GAME} <${env.SENDER_EMAIL}>` }
    : null

export const mine = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({ canSend: v.boolean(), email: v.union(v.null(), v.string()) }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    if (!userId) return null
    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    )
    return { canSend: sender() !== null, email }
  },
})

export const sendLink = mutation({
  args: { email: v.string() },
  returns: v.union(
    v.object({ status: v.literal('sent'), browserSecret: v.string() }),
    v.object({ status: v.literal('invalid') }),
    v.object({ status: v.literal('taken') }),
    v.object({ status: v.literal('wait'), forMs: v.number() }),
  ),
  handler: async (ctx, { email }) => {
    const userId = await requireUserId(ctx)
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
        url: `${env.SITE_URL ?? LIVE_SITE}/confirm-email`,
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

export const confirm = mutation({
  args: { emailCode: v.string(), browserSecret: v.string() },
  returns: v.union(
    v.literal('confirmed'),
    v.literal('expired'),
    v.literal('older-link'),
    v.literal('taken'),
    v.literal('other-player'),
  ),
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
