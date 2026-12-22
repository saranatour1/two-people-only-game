import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { wastedRanking } from '../stats'
import type { Need, NeedName } from './catalog'
import { msUntilAlarm } from './catalog'

export async function logEvent(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  money?: number,
) {
  await ctx.db.insert('events', { householdId, text, money })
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
  await ctx.scheduler.runAfter(delay, internal.house.needAlarm, {
    householdId,
    name,
    setAt: need.at,
  })
}

/** The only way to change a house's wasted total, so the ranking always matches. */
export async function patchHousehold(
  ctx: MutationCtx,
  before: Doc<'households'>,
  patch: Partial<Omit<Doc<'households'>, '_id' | '_creationTime'>>,
) {
  await ctx.db.patch('households', before._id, patch)
  if (patch.wasted !== undefined && patch.wasted !== before.wasted) {
    const after = (await ctx.db.get('households', before._id))!
    await wastedRanking.replaceOrInsert(ctx, before, after)
  }
}
