import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { Visits } from './visits'

/** Works from what is stored now, so two changes in one mutation both count. */
export async function patchVisits(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (visits: Visits) => Partial<Visits>,
): Promise<void> {
  const household = await ctx.db.get('households', householdId)
  if (!household) return
  const { visits = {} } = household
  await ctx.db.patch('households', householdId, {
    visits: { ...visits, ...change(visits) },
  })
}

const cameHome = (
  ctx: MutationCtx,
  userId: Id<'users'>,
  householdId: Id<'households'>,
) =>
  patchVisits(ctx, householdId, ({ out = {} }) => {
    const { [userId]: _, ...others } = out
    return { out: others }
  })

/** A guest goes, whoever wanted that. Does nothing for somebody who is no guest. */
export async function endVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
  /** Where they live. */
  householdId: Id<'households'>,
): Promise<void> {
  const home = await ctx.db.get('households', householdId)
  const visit = home?.visits?.out?.[userId]
  if (!visit) return
  await cameHome(ctx, userId, householdId)
  await patchVisits(ctx, visit.householdId, ({ guests = [] }) => ({
    guests: guests.filter((guest) => guest.userId !== userId),
  }))
}

/** Everybody goes home, because nobody who lives here is there any more. */
export async function sendAllOut(
  ctx: MutationCtx,
  { _id, visits }: Pick<Doc<'households'>, '_id' | 'visits'>,
): Promise<void> {
  if (!visits?.guests?.length) return
  for (const { userId, householdId } of visits.guests)
    await cameHome(ctx, userId, householdId)
  await patchVisits(ctx, _id, () => ({ guests: [] }))
}
