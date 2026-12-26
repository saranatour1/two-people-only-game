import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { requireHome } from '../lib/access'
import { MAX_BOXES } from '../lib/catalog'
import { doingOnceBack } from '../lib/doing'
import { internalMutation, mutation, query } from '../lib/functions'
import { petPlace } from '../lib/pet'
import { freeFlat } from '../lib/residents'
import { patchVisits } from '../lib/visiting'
import { neighbourAt, patchRoom, roomsAround } from '../lib/rooms'
import { neighboursIn } from '../lib/coordinates'
import { lookOf, playerOf, userOf } from '../lib/users'
import { RANKING_WRITE_QUEUE, wastedRanking } from './stats'
import { getHousehold, patchHousehold, roomOrOld } from '../lib/household'
import type { Household } from '../lib/household'

const RING_COOLDOWN_MS = 60_000

async function livesIn(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<boolean> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  return user ? user.householdId === householdId : false
}

const landing = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return null
    const rooms = await roomsAround(ctx, householdId)
    const mine = rooms.find((room) => room.householdId === householdId)
    if (mine?.building === undefined || mine.flat === undefined) return null
    return {
      building: mine.building,
      myFlat: mine.flat,
      flats: rooms.map(({ flat, lit, boxOnMat }) => ({
        flat: flat!,
        lit,
        boxOnMat,
      })),
    }
  },
})

const people = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return []
    return await Promise.all(
      (await aboutIn(ctx, householdId)).map(
        async ({ user, flat, resident, awayUntil }) => ({
          userId: user._id,
          flat,
          resident,
          awayUntil,
          look: await lookOf(ctx, user._id),
        }),
      ),
    )
  },
})

const steps = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    const home = user && user.householdId
    return home ? await neighboursIn(ctx, home, ['town', 'stairs']) : []
  },
})

async function aboutIn(ctx: QueryCtx, mine: Id<'households'>) {
  const litNeighbours = (await roomsAround(ctx, mine)).filter(
    ({ householdId, lit }) => lit && householdId !== mine,
  )
  const households = await Promise.all(
    litNeighbours.map(({ householdId }) =>
      getHousehold(ctx, householdId, 'players', 'residents', 'room'),
    ),
  )
  const people = await Promise.all(
    households
      .filter((household) => household !== null)
      .flatMap((household) =>
        household.residents.map(async (_id, resident) => {
          const user = await playerOf(ctx, _id)
          if (!user?.online) return []
          const { state, awayUntil } = doingOnceBack(user, household)
          return state === 'free'
            ? [{ user, flat: household.room.flat!, resident, awayUntil }]
            : []
        }),
      ),
  )
  return people.flat()
}

export const settle = internalMutation({
  args: { householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, { householdId }) => {
    const household = await getHousehold(ctx, householdId, 'room')
    if (!household || household.room.building !== undefined) return null
    await wastedRanking.insertIfDoesNotExist(
      ctx,
      household,
      RANKING_WRITE_QUEUE,
    )
    await patchRoom(ctx, householdId, await freeFlat(ctx))
    return null
  },
})

async function requireNeighbour(
  ctx: MutationCtx,
  home: Pick<Household, '_id'>,
  flat: number,
) {
  const neighbour = await neighbourAt(ctx, home, flat, 'bell', 'mat')
  if (!neighbour) throw new ConvexError('Nobody lives there yet.')
  return neighbour
}

export async function ringBell(
  ctx: MutationCtx,
  household: Household,
  flat: number,
): Promise<Id<'households'>> {
  const neighbour = await requireNeighbour(ctx, household, flat)
  const { flat: fromFlat } = await roomOrOld(ctx, household._id)
  const now = Date.now()
  if (
    now - (household.rangAt ?? 0) < RING_COOLDOWN_MS ||
    now - (neighbour.bell?.at ?? 0) < RING_COOLDOWN_MS
  ) {
    throw new ConvexError('Give them a minute.')
  }
  await patchHousehold(ctx, household, { rangAt: now })
  await patchHousehold(ctx, neighbour, {
    bell: { fromFlat: fromFlat!, at: now },
  })
  return neighbour._id
}

const ring = mutation({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const { user, household } = await requireHome(ctx, 'petAt', 'room')
    const petAt = petPlace(household)
    if (petAt.at === 'out' && petAt.userId === user._id)
      throw new ConvexError(
        `Take ${household.petName} home first. Two pets in one flat is a war.`,
      )
    const theirs = await ringBell(ctx, household, flat)
    const at = Date.now()
    await patchVisits(ctx, household._id, () => ({ rang: { flat, at } }))
    await patchVisits(ctx, theirs, () => ({
      knock: { householdId: household._id, flat: household.room.flat!, at },
    }))
    return null
  },
})

const leaveBox = mutation({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const { household } = await requireHome(ctx, 'room')
    const neighbour = await requireNeighbour(ctx, household, flat)
    if (household.boxes < 1) throw new ConvexError('You have no box.')
    if (neighbour.mat) throw new ConvexError('There is a box there already.')
    await patchHousehold(ctx, household, { boxes: household.boxes - 1 })
    await patchHousehold(ctx, neighbour, {
      mat: { fromFlat: household.room.flat! },
    })
    await patchRoom(ctx, neighbour._id, { boxOnMat: true })
    return null
  },
})

const takeBox = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireHome(ctx, 'mat')
    if (!household.mat) throw new ConvexError('Your partner was faster.')
    if (household.boxes >= MAX_BOXES)
      throw new ConvexError('That is enough cardboard for one home.')
    await patchHousehold(ctx, household, {
      mat: undefined,
      boxes: household.boxes + 1,
    })
    await patchRoom(ctx, household._id, { boxOnMat: false })
    return null
  },
})

export const neighboursApi = {
  landing,
  people,
  steps,
  ring,
  leaveBox,
  takeBox,
}
