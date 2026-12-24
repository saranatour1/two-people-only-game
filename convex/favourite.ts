import { v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome } from './lib/access'
import { arrivedIn, findArrival, nextArrival } from './lib/arrivals'
import { STAYS_ON_LAP_MS, sitsOnSofa } from './lib/care'
import { FULL_LEVEL, MAX_PLAYERS, needLevel } from './lib/catalog'
import { learn } from './lib/cookbook'
import { doingOf } from './lib/doing'
import * as rules from './lib/favourite'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { petPlace, washOf } from './lib/pet'
import {
  SOOTHES,
  afterPetDeed,
  annoyedBy,
  soothed,
  withPetMood,
} from './lib/petAnger'
import { residentsOf, usersIn } from './lib/residents'
import { homeQuery, homeView } from './lib/homeView'

type Home = Doc<'households'>

/** In front of the sofa, between the two of you and the coffee table. */
const FRONT_OF_SOFA = { x: 1.9, z: 2.3, turn: -Math.PI / 2 }
/** Holds on to it a little longer, so it does not wander off before it jumps. */
const HELD_LONGER_MS = 2_000

const isFull = ({ needs }: Home, now: number) =>
  // Not quite full is too full as well, by the time it would ask.
  needLevel('food', needs.food, now) > FULL_LEVEL - 25

/**
 * The pet remembers what somebody did to it. Any feature can call it, and it
 * never fails. Only for what the pet itself has noticed. How it took that also
 * makes them angry at it, or helps them get over it.
 */
export async function rememberDeed(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  deed: rules.Deed,
): Promise<void> {
  const now = Date.now()
  await patchHousehold(ctx, { _id: householdId }, (house) => ({
    favourite: rules.afterDeed(
      house.favourite,
      { userId, deed, now, isFull: isFull(house, now) },
      Math.random,
    ),
    anger: {
      ...house.anger,
      petMoods: withPetMood(house.anger?.petMoods, userId, (mood) =>
        afterPetDeed(mood, deed, now),
      ),
    },
  }))
}

/**
 * Everything the browser may know. What your partner did stays a secret until
 * the pet has picked. Never reads `users`, like players.current.
 */
export const view = homeView({
  returns: v.object({
    wish: v.union(v.null(), rules.wishValidator),
    met: v.number(),
    /** It waits for both of you on the sofa. */
    ready: v.boolean(),
    pickingUntil: v.union(v.null(), v.number()),
    /** What you did for it yourself this evening, by the name of the deed. */
    mine: v.record(v.string(), v.number()),
    last: v.union(v.null(), rules.pickValidator),
    streak: v.number(),
    wins: v.record(v.id('users'), v.number()),
  }),
  of: (home, userId) => {
    return rules.eveningFor(home.favourite ?? {}, userId)
  },
})
export const current = homeQuery(view)

/** Both of you, if you sit on the sofa and have nothing else to do. */
export async function bothOnSofa(
  ctx: MutationCtx,
  household: Home,
): Promise<[Id<'users'>, Id<'users'>] | null> {
  const now = Date.now()
  const residents = await residentsOf(ctx, household._id)
  const sitting = residents.filter(
    (resident) =>
      resident.online &&
      sitsOnSofa(resident.spot) &&
      doingOf(resident, household, now).state === 'free',
  )
  return sitting.length === MAX_PLAYERS
    ? [sitting[0]._id, sitting[1]._id]
    : null
}

/** You both sit down. False when it is not time, or it has something better to do. */
export const gather = mutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    const now = Date.now()
    const { favourite } = household
    const { at } = petPlace(household)
    if (!rules.isTimeForSofa(favourite)) return false
    // The other browser was faster.
    if ((favourite?.pickingUntil ?? 0) > now) return true
    if ((at !== 'flat' && at !== 'lap') || washOf(household, now)) return false
    // Not out of somebody's hands.
    if ((household.care?.held?.until ?? 0) > now) return false
    if (!(await bothOnSofa(ctx, household))) return false
    const until = now + rules.MAKES_UP_ITS_MIND_MS
    await patchHousehold(ctx, household, ({ favourite: before, care }) => ({
      petAt: { at: 'flat' },
      favourite: { ...before, pickingUntil: until },
      // Whatever it was cross about, this is more interesting.
      care: {
        ...care,
        crossUntil: undefined,
        held: { ...FRONT_OF_SOFA, until: until + HELD_LONGER_MS },
      },
    }))
    await ctx.scheduler.runAt(until, internal.favourite.decide, {
      householdId: household._id,
      until,
    })
    return true
  },
})

export const decide = internalMutation({
  args: { householdId: v.id('households'), until: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, until }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || household.favourite?.pickingUntil !== until) return null
    const now = Date.now()
    const players = await bothOnSofa(ctx, household)
    // Somebody could not wait, or a feature took it somewhere. Next time.
    if (!players || petPlace(household).at !== 'flat') {
      await patchHousehold(ctx, household, ({ favourite, care }) => ({
        favourite: { ...favourite, pickingUntil: undefined },
        care: { ...care, held: undefined },
      }))
      return null
    }
    const brings = nextArrival(household)
    const picked = {
      ...rules.pickFavourite(household.favourite, players, now, Math.random),
      brings,
    }
    const loser = players.find((id) => id !== picked.winner)!
    await patchHousehold(ctx, household, ({ favourite, care, anger }) => ({
      anger: {
        ...anger,
        petMoods: withPetMood(
          withPetMood(anger?.petMoods, picked.winner, (mood) =>
            soothed(mood, SOOTHES.lap, now),
          ),
          loser,
          (mood) => annoyedBy(mood, { kind: 'picked', at: now }),
        ),
      },
      favourite: {
        ...rules.afterPick(
          favourite ?? {},
          picked,
          isFull(household, now),
          Math.random,
        ),
        arrived: [...arrivedIn(household), ...(brings ? [brings] : [])],
      },
      petAt: { at: 'lap', userId: picked.winner },
      care: {
        ...care,
        held: undefined,
        lapSince: now,
        lapAgainAt: undefined,
      },
    }))
    await ctx.scheduler.runAfter(STAYS_ON_LAP_MS.max, internal.care.hopOff, {
      householdId,
      lapSince: now,
    })
    const names = Object.fromEntries(
      (await usersIn(ctx, householdId)).map(({ _id, name }) => [
        _id,
        name ?? 'Someone',
      ]),
    )
    await logEvent(
      ctx,
      householdId,
      `${household.petName} picked ${names[picked.winner]}. ${rules.whyText(picked, (id) => names[id])}`,
      { kind: 'favourite', by: picked.winner },
    )
    await learn(ctx, { householdId, userId: picked.winner }, 'lap')
    const arrival = findArrival(brings)
    if (arrival)
      await logEvent(
        ctx,
        householdId,
        `New from now on: ${arrival.name}. ${arrival.says}`,
        { kind: 'home' },
      )
    return null
  },
})

export const hooks: Hooks<'favourite'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    await patchHousehold(ctx, { _id: householdId }, ({ favourite }) => ({
      favourite: favourite && rules.withoutLeaver(favourite, userId),
    }))
    return { arrived: household ? arrivedIn(household) : [] }
  },
  // Whoever knows more evenings brings them along.
  movedIn: async (ctx, { householdId }, kept) => {
    const { arrived = [] } = kept ?? {}
    if (arrived.length === 0) return
    await patchHousehold(ctx, { _id: householdId }, ({ favourite }) => ({
      favourite: {
        ...favourite,
        arrived: [...new Set([...(favourite?.arrived ?? []), ...arrived])],
      },
    }))
  },
}
