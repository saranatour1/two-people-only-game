import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { requireHome } from './lib/access'
import { MAX_BOXES } from './lib/catalog'
import { doingOf } from './lib/doing'
import { internalMutation, mutation, query } from './lib/functions'
import { petPlace } from './lib/pet'
import { freeFlat } from './lib/residents'
import { patchVisits } from './lib/visiting'
import { doorsAround, syncRoom } from './lib/rooms'
import { neighboursIn, stepOf } from './lib/coordinates'
import { lookOf, playerOf, userOf, usersIn } from './lib/users'
import { RANKING_WRITE_QUEUE, wastedRanking } from './stats'
import { getHousehold, patchHousehold } from './lib/household'
import type { Household } from './lib/household'

const RING_COOLDOWN_MS = 60_000

async function livesIn(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<boolean> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  return user ? user.householdId === householdId : false
}

export const landing = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return null
    const around = await doorsAround(ctx, householdId)
    if (!around) return null
    const { building, flat: myFlat } = around.mine
    if (building === undefined || myFlat === undefined) return null
    return {
      building,
      myFlat,
      flats: around.doors.map(({ flat, lit, boxOnMat }) => ({
        flat: flat!,
        lit,
        boxOnMat,
      })),
    }
  },
})

export const people = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return []
    return await Promise.all(
      (await aboutIn(ctx, householdId)).map(
        async ({ user, flat, resident }) => ({
          userId: user._id,
          flat,
          resident,
          look: await lookOf(ctx, user._id),
        }),
      ),
    )
  },
})

export const steps = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    const home = user && user.householdId
    return home ? await neighboursIn(ctx, home, ['town', 'stairs']) : []
  },
})

async function aboutIn(ctx: QueryCtx, mine: Id<'households'>) {
  const { doors = [] } = (await doorsAround(ctx, mine)) ?? {}
  const litNeighbours = doors.filter(
    ({ householdId, lit }) => lit && householdId !== mine,
  )
  const households = await Promise.all(
    litNeighbours.map(({ householdId }) => getHousehold(ctx, householdId)),
  )
  const now = Date.now()
  const people = await Promise.all(
    households
      .filter((household) => household !== null)
      .flatMap((household) =>
        (household.residents ?? []).map(async (_id, resident) => {
          const user = await playerOf(ctx, _id)
          return user?.online && doingOf(user, household, now).state === 'free'
            ? [{ user, flat: household.flat!, resident }]
            : []
        }),
      ),
  )
  return people.flat()
}

export const outside = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return []
    const found = await Promise.all(
      (await aboutIn(ctx, householdId)).map(
        async ({ user, flat, resident }) => {
          const step = await stepOf(ctx, user._id)
          if (step?.spot.place !== 'town' && step?.spot.place !== 'stairs')
            return []
          const look = await lookOf(ctx, user._id)
          return [{ flat, resident, look, ...step }]
        },
      ),
    )
    return found.flat()
  },
})

export const settle = internalMutation({
  args: { householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, { householdId }) => {
    const household = await getHousehold(ctx, householdId)
    if (!household || household.building !== undefined) return null
    await wastedRanking.insertIfDoesNotExist(
      ctx,
      household,
      RANKING_WRITE_QUEUE,
    )
    const players = await usersIn(ctx, householdId)
    const address = await freeFlat(ctx)
    await patchHousehold(
      ctx,
      { _id: householdId },
      {
        ...address,
        residents: players.map((player) => player._id),
      },
    )
    await syncRoom(ctx, householdId)
    return null
  },
})

async function requireNeighbour(
  ctx: MutationCtx,
  home: Household,
  flat: number,
) {
  const neighbour =
    home.building === undefined || flat === home.flat
      ? null
      : await ctx.db
          .query('households')
          .withIndex('by_building_and_flat', (q) =>
            q.eq('building', home.building).eq('flat', flat),
          )
          .first()
  if (!neighbour) throw new ConvexError('Nobody lives there yet.')
  return neighbour
}

export async function ringBell(
  ctx: MutationCtx,
  household: Household,
  flat: number,
): Promise<Id<'households'>> {
  const neighbour = await requireNeighbour(ctx, household, flat)
  const now = Date.now()
  if (
    now - (household.rangAt ?? 0) < RING_COOLDOWN_MS ||
    now - (neighbour.bell?.at ?? 0) < RING_COOLDOWN_MS
  ) {
    throw new ConvexError('Give them a minute.')
  }
  await patchHousehold(ctx, household, { rangAt: now })
  await patchHousehold(ctx, neighbour, {
    bell: { fromFlat: household.flat!, at: now },
  })
  return neighbour._id
}

export const ring = mutation({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const { user, household } = await requireHome(ctx)
    const petAt = petPlace(household)
    if (petAt.at === 'out' && petAt.userId === user._id)
      throw new ConvexError(
        `Take ${household.petName} home first. Two pets in one flat is a war.`,
      )
    const theirs = await ringBell(ctx, household, flat)
    const at = Date.now()
    await patchVisits(ctx, household._id, () => ({ rang: { flat, at } }))
    await patchVisits(ctx, theirs, () => ({
      knock: { householdId: household._id, flat: household.flat!, at },
    }))
    return null
  },
})

export const leaveBox = mutation({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const { household } = await requireHome(ctx)
    const neighbour = await requireNeighbour(ctx, household, flat)
    if (household.boxes < 1) throw new ConvexError('You have no box.')
    if (neighbour.mat) throw new ConvexError('There is a box there already.')
    await patchHousehold(ctx, household, { boxes: household.boxes - 1 })
    await patchHousehold(ctx, neighbour, { mat: { fromFlat: household.flat! } })
    await syncRoom(ctx, neighbour._id)
    return null
  },
})

export const takeBox = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    if (!household.mat) throw new ConvexError('Your partner was faster.')
    if (household.boxes >= MAX_BOXES)
      throw new ConvexError('That is enough cardboard for one home.')
    await patchHousehold(ctx, household, {
      mat: undefined,
      boxes: household.boxes + 1,
    })
    await syncRoom(ctx, household._id)
    return null
  },
})
