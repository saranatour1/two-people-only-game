import { v } from 'convex/values'
import { requireHome } from '../lib/access'
import { writerOf } from '../lib/diary'
import { mutation } from '../lib/functions'
import { MAX_HEALTH } from '../lib/health'
import { logEvent } from '../lib/house'
import { hurt } from '../lib/players'

const HURTS = 1
const HEALTH_KEPT_BY_TOES = 30
const DIARY_LINE_EVERY_MS = 15 * 60_000
const LOOK_BACK = 20
const FURNITURE = ['dining table', 'coffee table', 'bed', 'armchair']

const stub = mutation({
  args: { on: v.string() },
  handler: async (ctx, { on }) => {
    const { user, household, name } = await requireHome(ctx)
    if (user.spot?.place !== 'flat' || !FURNITURE.includes(on)) return null
    const health = household.players?.[user._id]?.health ?? MAX_HEALTH
    if (health > HEALTH_KEPT_BY_TOES) await hurt(ctx, user._id, HURTS)
    const latest = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) => q.eq('householdId', household._id))
      .order('desc')
      .take(LOOK_BACK)
    const known = latest.some(
      (line) =>
        line.kind === 'toe' &&
        writerOf(line) === user._id &&
        Date.now() - line._creationTime < DIARY_LINE_EVERY_MS,
    )
    if (!known)
      await logEvent(
        ctx,
        household._id,
        `${name} found the ${on} with a little toe.`,
        { kind: 'toe', by: user._id },
      )
    return null
  },
})

export const toesApi = { stub }
