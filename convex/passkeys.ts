import { v } from 'convex/values'
import { components } from './_generated/api'
import { query } from './_generated/server'
import { requireUser } from './lib/access'
import { mutation } from './lib/functions'
import { refusePassword, refusedPassword } from './lib/password'
import { SITE_NAME, siteDomain } from './lib/site'

export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      passkeyId: v.string(),
      name: v.nullable(v.string()),
      addedAt: v.number(),
    }),
  ),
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

export const startAdding = mutation({
  args: { password: v.string() },
  returns: v.union(
    v.object({
      status: v.literal('ready'),
      site: v.object({ id: v.string(), name: v.string() }),
      username: v.string(),
      userHandle: v.bytes(),
      challenge: v.bytes(),
      existing: v.array(v.bytes()),
    }),
    ...refusedPassword,
  ),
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

export const remove = mutation({
  args: { password: v.string(), passkeyId: v.string() },
  returns: v.union(
    v.object({ status: v.literal('removed') }),
    ...refusedPassword,
  ),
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
