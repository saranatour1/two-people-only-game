import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { MAX_HEALTH } from './lib/health'

const time = v.union(v.null(), v.number())

/**
 * How both residents are doing. Give the times to `doing` in lib/doing.ts, with
 * the browser's clock. The caller passes their own flat, so this never reads
 * `users` and does not run again when somebody walks.
 */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.array(
      v.object({
        _id: v.id('users'),
        deadUntil: time,
        jailUntil: time,
        shiftEndsAt: time,
        asleepSince: time,
        health: v.number(),
      }),
    ),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.residents.map((_id) => {
      const player = home.players?.[_id]
      return {
        _id,
        deadUntil: player?.deadUntil ?? null,
        jailUntil: player?.jailUntil ?? null,
        shiftEndsAt: player?.shiftEndsAt ?? null,
        asleepSince: player?.asleepSince ?? null,
        health: player?.health ?? MAX_HEALTH,
      }
    })
  },
})
