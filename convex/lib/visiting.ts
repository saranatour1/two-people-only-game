import { getAuthUserId } from '@convex-dev/auth/server'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { homeIdOf } from './users'
import { isGuest } from './visits'
import type { Visits } from './visits'
import { getHousehold, patchHousehold, usersLivingIn } from './household'
import type { Household } from './household'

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
) =>
  patchVisits(ctx, householdId, ({ out = {} }) => {
    const { [userId]: _, ...others } = out
    return { out: others }
  })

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

export async function flatOpenToCaller(ctx: QueryCtx, flat: number) {
  const userId = await getAuthUserId(ctx)
  const homeId = userId && (await homeIdOf(ctx, userId))
  const mine = homeId ? await getHousehold(ctx, homeId, 'visits') : null
  if (!userId || mine?.building === undefined) return null
  if (mine.flat === flat) return { host: mine, mine, isGuest: false }
  const visit = mine.visits?.out?.[userId]
  const host =
    visit?.flat === flat
      ? await getHousehold(ctx, visit.householdId, 'visits')
      : null
  return host && isGuest(host.visits, userId)
    ? { host, mine, isGuest: true }
    : null
}

export const otherPeopleInside = async (
  ctx: QueryCtx,
  {
    host,
    mine,
  }: {
    host: Household<'visits'>
    mine: Household
  },
) => ({
  residents:
    host._id === mine._id
      ? []
      : (await usersLivingIn(ctx, host._id)).map(({ _id }) => _id),
  guests: (host.visits?.guests ?? []).filter(
    ({ householdId }) => householdId !== mine._id,
  ),
})
