import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { RANKING_WRITE_QUEUE, wastedRanking } from '../stats'
import type { Need, NeedName } from './catalog'
import { msUntilAlarm } from './catalog'
import { newlyReached } from './milestones'

/** Writes a line in the diary. Whatever is worth a milestone is worth a line. */
export async function logEvent(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  about: { kind: string; by?: Id<'users'>; money?: number },
) {
  await ctx.db.insert('events', { householdId, text, ...about })
  const house = await ctx.db.get('households', householdId)
  if (!house) return
  const reached = newlyReached(
    house,
    house.milestones?.reached ?? {},
    about,
    Date.now(),
  )
  // Later, because the caller may still be counting its own money.
  if (reached.length > 0)
    await ctx.scheduler.runAfter(0, internal.milestones.reach, {
      householdId,
      ids: reached.map(({ id }) => id),
    })
}

/**
 * Wakes the house up when a need gets low. Older alarms for the same need are
 * not cancelled: they see that the need has changed since and do nothing.
 */
export async function scheduleNeedAlarm(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  name: NeedName,
  need: Need,
) {
  const delay = msUntilAlarm(name, need)
  if (delay === null) return
  await ctx.scheduler.runAt(need.at + delay, internal.house.needAlarm, {
    householdId,
    name,
    setAt: need.at,
  })
}

// Players are left out: they change through patchPlayer in lib/players.ts.
type HouseholdPatch = Partial<
  Omit<Doc<'households'>, '_id' | '_creationTime' | 'players'>
>

/**
 * The only way to change a house's wasted total, so the ranking always matches.
 * Give it a function when the new value depends on the old one and something
 * else in the same mutation may have changed the house already.
 */
export async function patchHousehold(
  ctx: MutationCtx,
  { _id }: Pick<Doc<'households'>, '_id'>,
  change: HouseholdPatch | ((house: Doc<'households'>) => HouseholdPatch),
) {
  // Read again, because the caller's copy may be older than the last change.
  const before = (await ctx.db.get('households', _id))!
  const patch = typeof change === 'function' ? change(before) : change
  await ctx.db.patch('households', _id, patch)
  if (patch.wasted !== undefined && patch.wasted !== before.wasted) {
    const after = (await ctx.db.get('households', _id))!
    await wastedRanking.replaceOrInsert(ctx, before, after, RANKING_WRITE_QUEUE)
  }
}
