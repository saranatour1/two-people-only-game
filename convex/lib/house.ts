import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { callOffAlarms, setAlarm } from './alarms'
import type { Need, NeedName } from './catalog'
import { msUntilAlarm } from './catalog'
import { afterAction } from './afterAction'
import { takeChanges } from './changes'
import {
  alsoReadFor,
  milestonesOn,
  reachedBy,
  reachedSoFar,
  WATCHED,
} from './milestones'
import type { Milestone } from './milestones'
import { getHousehold, patchHousehold, readNamed } from './household'

export async function logEvent(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  about: { kind: string; by?: Id<'users'>; money?: number },
) {
  const { by: userId, ...rest } = about
  await ctx.db.insert('events', { householdId, text, userId, ...rest })
  const possible = milestonesOn(about)
  if (possible.length === 0) return
  const house = await readNamed(
    ctx,
    householdId,
    possible.flatMap(({ reads = [] }) => reads),
  )
  if (!house) return
  const now = Date.now()
  const reached = possible.filter(
    ({ isReached }) => isReached?.(house, about, now) ?? true,
  )
  if (reached.length > 0)
    afterAction(ctx, () => reach(ctx, householdId, reached))
}

export async function reachMilestones(ctx: MutationCtx): Promise<void> {
  for (
    let changes = takeChanges(ctx);
    changes.length > 0;
    changes = takeChanges(ctx)
  )
    for (const [householdId, before] of changes) {
      const changed = Object.keys(before)
      const after = await readNamed(ctx, householdId, alsoReadFor(changed))
      if (!after) continue
      const reached = reachedBy(
        { ...after, ...before },
        after,
        changed,
        Date.now(),
      )
      if (reached.length > 0) await reach(ctx, householdId, reached)
    }
}

export async function payMissedMilestones(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  const house = await readNamed(ctx, householdId, [...WATCHED])
  if (house) await reach(ctx, householdId, reachedSoFar(house, Date.now()))
}

async function reach(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  milestones: ReadonlyArray<Milestone>,
) {
  const house = await getHousehold(ctx, householdId, 'milestones')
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
  if (delay === null) return await callOffAlarms(ctx, householdId, [name])
  const endsAt = Math.ceil(need.at + delay)
  const job = await ctx.scheduler.runAt(
    endsAt,
    internal.model.house.needAlarm,
    { householdId, name, setAt: need.at },
  )
  await setAlarm(ctx, householdId, name, { endsAt, job })
}
