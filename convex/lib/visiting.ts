import { getAuthUserId } from '@convex-dev/auth/server'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { homeIdOf } from './users'
import type { Visits } from './visits'
import {
  getHousehold,
  patchHousehold,
  roomOf,
  usersLivingIn,
} from './household'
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

export async function visitOf(ctx: QueryCtx, userId: Id<'users'>) {
  const guest = await ctx.db
    .query('activities')
    .withIndex('by_userId_and_kind', (q) =>
      q.eq('userId', userId).eq('kind', 'visits.guest'),
    )
    .first()
  if (guest?.kind !== 'visits.guest') return null
  return { householdId: guest.householdId, at: guest.startedAt ?? 0 }
}

export async function endVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const visit = await visitOf(ctx, userId)
  if (!visit) return
  await patchVisits(ctx, visit.householdId, ({ guests = [] }) => ({
    guests: guests.filter((guest) => guest.userId !== userId),
  }))
}

export async function sendAllOut(
  ctx: MutationCtx,
  { _id, visits }: Pick<Household<'visits'>, '_id' | 'visits'>,
): Promise<void> {
  if (visits?.guests?.length)
    await patchVisits(ctx, _id, () => ({ guests: [] }))
}

export async function visitsOf(
  ctx: QueryCtx,
  residents: ReadonlyArray<Id<'users'>>,
) {
  const found = await Promise.all(
    residents.map(async (userId) => {
      const visit = await visitOf(ctx, userId)
      const room = visit && (await roomOf(ctx, visit.householdId))
      return room?.flat === undefined
        ? []
        : [{ userId, flat: room.flat, at: visit!.at }]
    }),
  )
  return found.flat()
}

export async function flatOpenToCaller(ctx: QueryCtx, flat: number) {
  const userId = await getAuthUserId(ctx)
  const homeId = userId && (await homeIdOf(ctx, userId))
  const mine = homeId ? await getHousehold(ctx, homeId, 'visits', 'room') : null
  if (!userId || mine?.room.building === undefined) return null
  if (mine.room.flat === flat) return { host: mine, mine, isGuest: false }
  const visit = await visitOf(ctx, userId)
  const host =
    visit && (await getHousehold(ctx, visit.householdId, 'visits', 'room'))
  return host?.room.flat === flat ? { host, mine, isGuest: true } : null
}

export const otherPeopleInside = async (
  ctx: QueryCtx,
  { host, mine }: { host: Household<'visits'>; mine: Household },
) => ({
  residents:
    host._id === mine._id
      ? []
      : (await usersLivingIn(ctx, host._id)).map(({ _id }) => _id),
  guests: (host.visits?.guests ?? []).filter(
    ({ householdId }) => householdId !== mine._id,
  ),
})
