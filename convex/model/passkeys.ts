import { v } from 'convex/values'
import { components } from '../_generated/api'
import { requireUser } from '../lib/access'
import { mutation, query } from '../lib/functions'
import { refusePassword } from '../lib/password'
import { SITE_NAME, siteDomain } from '../lib/site'

const mine = query({
  args: {},
  handler: async (ctx) => {
    const { _id: userId } = await requireUser(ctx)
    const passkeys = await ctx.runQuery(
      components.authPasskey.registration.listPasskeys,
      { userId },
    )
    return passkeys.map(({ passkeyId, name, createdAt }) => ({
      passkeyId,
      name: name ?? null,
      addedAt: createdAt,
    }))
  },
})

const startAdding = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const { _id: userId } = await requireUser(ctx)
    const refused = await refusePassword(ctx, userId, password)
    if (refused) return refused
    const username = await ctx.runQuery(
      components.authUsername.public.getUsername,
      { userId },
    )
    if (username === null) throw new Error('This player has no username.')
    const { challenge, userHandle, excludeCredentials } = await ctx.runMutation(
      components.authPasskey.registration.startRegistrationForExistingUser,
      { verifiedUserId: userId },
    )
    return {
      status: 'ready' as const,
      site: { id: siteDomain, name: SITE_NAME },
      username,
      userHandle,
      challenge,
      existing: excludeCredentials.map(({ id }) => id),
    }
  },
})

const remove = mutation({
  args: { password: v.string(), passkeyId: v.string() },
  handler: async (ctx, { password, passkeyId }) => {
    const { _id: userId } = await requireUser(ctx)
    const refused = await refusePassword(ctx, userId, password)
    if (refused) return refused
    await ctx.runMutation(components.authPasskey.registration.deletePasskey, {
      userId,
      passkeyId,
    })
    return { status: 'removed' as const }
  },
})

export const passkeysApi = { mine, startAdding, remove }
