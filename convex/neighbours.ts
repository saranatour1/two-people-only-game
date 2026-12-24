import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireHome } from './lib/access'
import { FLATS_PER_BUILDING, MAX_BOXES } from './lib/catalog'
import { doingOf } from './lib/doing'
import { internalMutation, mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { blobLook, lookValidator } from './lib/look'
import { freeFlat, usersIn } from './lib/residents'
import { goingValidator, spotValidator } from './schema'
import { wastedRanking } from './stats'

const RING_COOLDOWN_MS = 60_000

/**
 * The doors on your landing: a flat number, whether someone is in, and whether
 * a box is on the mat. The caller passes their own
 * flat, so this never reads `users` and does not run again when somebody walks.
 */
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
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    const { building, flat: myFlat } = home
    if (building === undefined || myFlat === undefined) return null
    const flats = await ctx.db
      .query('households')
      .withIndex('by_building_and_flat', (q) => q.eq('building', building))
      .take(FLATS_PER_BUILDING)
    return {
      building,
      myFlat,
      flats: flats.map((flat) => ({
        flat: flat.flat!,
        lit: flat.lit ?? false,
        boxOnMat: flat.mat !== undefined,
      })),
    }
  },
})

/**
 * Where someone is, if it is there. Asks for the place, so that a query does not
 * run again with every step they take anywhere else.
 */
const stepIn = async (
  ctx: QueryCtx,
  userId: Id<'users'>,
  place: 'stairs' | 'town',
) =>
  await ctx.db
    .query('whereabouts')
    .withIndex('by_userId_and_place', (q) =>
      q.eq('userId', userId).eq('spot.place', place),
    )
    .unique()

/**
 * The people from the other flats of your building who are on the stairs or out
 * in town. Never what they do at home, and never their names, because those are
 * also what they sign in with. Runs again with every step they take, so only ask
 * while you are out there yourself.
 */
export const outside = query({
  args: { householdId: v.id('households') },
  returns: v.array(
    v.object({
      flat: v.number(),
      /** Which of the two in that flat. */
      resident: v.number(),
      look: v.union(v.null(), lookValidator),
      spot: spotValidator,
      going: v.union(v.null(), goingValidator),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return []
    const { building } = home
    if (building === undefined) return []
    const flats = await ctx.db
      .query('households')
      .withIndex('by_building_and_flat', (q) => q.eq('building', building))
      .take(FLATS_PER_BUILDING)
    const now = Date.now()
    const people = await Promise.all(
      flats
        .filter(({ _id }) => _id !== householdId)
        .flatMap((household) =>
          (household.residents ?? []).map(async (_id, resident) => {
            const user = await ctx.db.get('users', _id)
            if (!user?.online || doingOf(user, household, now).state !== 'free')
              return []
            const row =
              (await stepIn(ctx, _id, 'town')) ??
              (await stepIn(ctx, _id, 'stairs'))
            if (!row?.spot) return []
            const { spot, going = null } = row
            const look = blobLook(user.look)
            return [{ flat: household.flat!, resident, look, spot, going }]
          }),
        ),
    )
    return people.flat()
  },
})

/** Gives a new flat its front door and its place in the ranking. */
export const settle = internalMutation({
  args: { householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, { householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || household.building !== undefined) return null
    await wastedRanking.insertIfDoesNotExist(ctx, household)
    const players = await usersIn(ctx, householdId)
    await ctx.db.patch('households', householdId, {
      ...(await freeFlat(ctx)),
      residents: players.map((player) => player._id),
    })
    return null
  },
})

/** Someone else's flat in the caller's own building, never in any other. */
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

/** Rings a neighbour's bell, whatever happens afterwards. */
export async function ringBell(
  ctx: MutationCtx,
  household: Doc<'households'>,
  flat: number,
): Promise<void> {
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
}

export const ring = mutation({
  args: { flat: v.number() },
  returns: v.null(),
  handler: async (ctx, { flat }) => {
    const { household } = await requireHome(ctx)
    await ringBell(ctx, household, flat)
    return null
  },
})

/** Gives a neighbour one of your cardboard boxes. Nothing worth money can be given. */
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
    return null
  },
})
