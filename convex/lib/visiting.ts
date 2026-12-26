import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { Visits } from './visits'
import { getHousehold, patchHousehold } from './household'
import type { Household } from './household'
import { without } from './select'

export async function patchVisits(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (visits: Visits) => Partial<Visits>,
): Promise<void> {
  const household = await getHousehold(ctx, householdId, 'visits')
  if (!household) return
  const { visits = {} } = household
  await patchHousehold(
    ctx,
    { _id: householdId },
    {
      visits: { ...visits, ...change(visits) },
    },
  )
}

const cameHome = (
  ctx: MutationCtx,
  userId: Id<'users'>,
  householdId: Id<'households'>,
) => patchVisits(ctx, householdId, ({ out }) => ({ out: without(out, userId) }))

export async function endVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
  householdId: Id<'households'>,
): Promise<void> {
  const home = await getHousehold(ctx, householdId, 'visits')
  const visit = home?.visits?.out?.[userId]
  if (!visit) return
  await cameHome(ctx, userId, householdId)
  await patchVisits(ctx, visit.householdId, ({ guests = [] }) => ({
    guests: guests.filter((guest) => guest.userId !== userId),
  }))
}

export async function sendAllOut(
  ctx: MutationCtx,
  { _id, visits }: Pick<Household<'visits'>, '_id' | 'visits'>,
): Promise<void> {
  if (!visits?.guests?.length) return
  for (const { userId, householdId } of visits.guests)
    await cameHome(ctx, userId, householdId)
  await patchVisits(ctx, _id, () => ({ guests: [] }))
}
