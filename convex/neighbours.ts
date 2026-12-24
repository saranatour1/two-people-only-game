import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireHome } from './lib/access'
import { MAX_BOXES } from './lib/catalog'
import { doingOf } from './lib/doing'
import { internalMutation, mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { blobLook, lookValidator } from './lib/look'
import { petPlace } from './lib/pet'
import { freeFlat, usersIn } from './lib/residents'
import { patchVisits } from './lib/visiting'
import { doorsAround, syncRoom } from './lib/rooms'
import { neighboursIn, stepOf } from './lib/sessions'
import { goingValidator, spotValidator } from './schema'
import { RANKING_WRITE_QUEUE, wastedRanking } from './stats'

const RING_COOLDOWN_MS = 60_000

async function livesIn(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<boolean> {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await ctx.db.get('users', userId))
  return user ? user.householdId === householdId : false
}

export const landing = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      building: v.number(),
      myFlat: v.number(),
      flats: v.array(
        v.object({ flat: v.number(), lit: v.boolean(), boxOnMat: v.boolean() }),
      ),
    }),
  ),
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
  returns: v.array(
    v.object({
      userId: v.id('users'),
      flat: v.number(),
      resident: v.number(),
      look: v.union(v.null(), lookValidator),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return []
    return (await aboutIn(ctx, householdId)).map(
      ({ user, flat, resident }) => ({
        userId: user._id,
        flat,
        resident,
        look: blobLook(user.look),
      }),
    )
  },
})

export const steps = query({
  args: {},
  returns: v.array(
    v.object({
      userId: v.id('users'),
      spot: spotValidator,
      going: v.union(v.null(), goingValidator),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    const home = user && user.householdId
    const rows = home ? await neighboursIn(ctx, home, ['town', 'stairs']) : []
    return rows.flatMap(({ userId, spot, going = null }) =>
      spot ? [{ userId, spot, going }] : [],
    )
  },
})

async function aboutIn(ctx: QueryCtx, mine: Id<'households'>) {
  const { doors = [] } = (await doorsAround(ctx, mine)) ?? {}
  const litNeighbours = doors.filter(
    ({ householdId, lit }) => lit && householdId !== mine,
  )
  const households = await Promise.all(
    litNeighbours.map(({ householdId }) =>
      ctx.db.get('households', householdId),
    ),
  )
  const now = Date.now()
  const people = await Promise.all(
    households
      .filter((household) => household !== null)
      .flatMap((household) =>
        (household.residents ?? []).map(async (_id, resident) => {
          const user = await ctx.db.get('users', _id)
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
  returns: v.array(
    v.object({
      flat: v.number(),
      resident: v.number(),
      look: v.union(v.null(), lookValidator),
      spot: spotValidator,
      going: v.union(v.null(), goingValidator),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    if (!(await livesIn(ctx, householdId))) return []
    const found = await Promise.all(
      (await aboutIn(ctx, householdId)).map(
        async ({ user, flat, resident }) => {
          const step = await stepOf(ctx, user._id)
          if (step?.spot.place !== 'town' && step?.spot.place !== 'stairs')
            return []
          return [{ flat, resident, look: blobLook(user.look), ...step }]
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
    const household = await ctx.db.get('households', householdId)
    if (!household || household.building !== undefined) return null
    await wastedRanking.insertIfDoesNotExist(
      ctx,
      household,
      RANKING_WRITE_QUEUE,
    )
    const players = await usersIn(ctx, householdId)
    const address = await freeFlat(ctx)
    await ctx.db.patch('households', householdId, {
      ...address,
      residents: players.map((player) => player._id),
    })
    await syncRoom(ctx, householdId)
    return null
  },
})

async function requireNeighbour(
  ctx: MutationCtx,
  home: Doc<'households'>,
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
  household: Doc<'households'>,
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
  await ctx.db.patch('households', household._id, { rangAt: now })
  await ctx.db.patch('households', neighbour._id, {
    bell: { fromFlat: household.flat!, at: now },
  })
  return neighbour._id
}

export const ring = mutation({
  args: { flat: v.number() },
  returns: v.null(),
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
  returns: v.null(),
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
  returns: v.null(),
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
