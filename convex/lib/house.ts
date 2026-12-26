import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { Need, NeedName } from './catalog'
import { msUntilAlarm } from './catalog'
import { afterAction } from './afterAction'
import { newlyReached } from './milestones'
import type { Milestone } from './milestones'
import { getHousehold, patchHousehold } from './household'

export async function logEvent(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  about: { kind: string; by?: Id<'users'>; money?: number },
) {
  await ctx.db.insert('events', { householdId, text, ...about })
  const house = await getHousehold(ctx, householdId)
  if (!house) return
  const reached = newlyReached(
    house,
    house.milestones?.reached ?? {},
    about,
    Date.now(),
  )
  if (reached.length > 0)
    afterAction(ctx, () => reach(ctx, householdId, reached))
}

async function reach(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  milestones: ReadonlyArray<Milestone>,
) {
  const house = await getHousehold(ctx, householdId)
  if (!house) return
  const { reached = {} } = house.milestones ?? {}
  const fresh = milestones.filter(({ id }) => !Object.hasOwn(reached, id))
  if (fresh.length === 0) return
  const now = Date.now()
  await patchHousehold(ctx, house, {
    wallet: fresh.reduce((sum, { reward }) => sum + reward, house.wallet),
    milestones: {
      ...house.milestones,
      reached: {
        ...reached,
        ...Object.fromEntries(fresh.map(({ id }) => [id, now])),
      },
    },
  })
  for (const { name, reward } of fresh)
    await ctx.db.insert('events', {
      householdId,
      text: `Milestone: ${name}`,
      kind: 'milestone',
      money: reward,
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
