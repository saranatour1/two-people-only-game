import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { RANKING_WRITE_QUEUE, wastedRanking } from '../stats'
import type { Need, NeedName } from './catalog'
import { msUntilAlarm } from './catalog'
import { newlyReached } from './milestones'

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
  if (reached.length > 0)
    await ctx.scheduler.runAfter(0, internal.milestones.reach, {
      householdId,
      ids: reached.map(({ id }) => id),
    })
}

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

type HouseholdPatch = Partial<
  Omit<Doc<'households'>, '_id' | '_creationTime' | 'players'>
>

export async function patchHousehold(
  ctx: MutationCtx,
  { _id }: Pick<Doc<'households'>, '_id'>,
  change: HouseholdPatch | ((house: Doc<'households'>) => HouseholdPatch),
) {
  const before = (await ctx.db.get('households', _id))!
  const patch = typeof change === 'function' ? change(before) : change
  await ctx.db.patch('households', _id, patch)
  if (patch.wasted !== undefined && patch.wasted !== before.wasted) {
    const after = (await ctx.db.get('households', _id))!
    await wastedRanking.replaceOrInsert(ctx, before, after, RANKING_WRITE_QUEUE)
  }
}
