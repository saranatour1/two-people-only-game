import { v } from 'convex/values'
import { components } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

export const refusedPassword = [
  v.object({ status: v.literal('wrong') }),
  v.object({ status: v.literal('wait'), forMs: v.number() }),
] as const

export async function refusePassword(
  ctx: MutationCtx,
  userId: Id<'users'>,
  password: string,
) {
  const verified = await ctx.runMutation(
    components.authPassword.public.verifyPassword,
    { userId, password },
  )
  if (verified.success) return null
  return verified.userError.error === 'RATE_LIMITED'
    ? { status: 'wait' as const, forMs: verified.userError.retryAfterMs }
    : { status: 'wrong' as const }
}
