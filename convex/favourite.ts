import { v } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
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
import { logEvent } from './lib/house'
import { petPlace, washOf } from './lib/pet'
import {
  SOOTHES,
  afterPetDeed,
  annoyedBy,
  soothed,
  withPetMood,
} from './lib/petAnger'
import { residentsOf } from './lib/residents'
import { homeQuery, homeView } from './lib/homeView'
import { usersIn } from './lib/users'
import { getHousehold, patchHousehold } from './lib/household'
import type { Household } from './lib/household'

type Home = Household

const FRONT_OF_SOFA = { x: 1.9, z: 2.3, turn: -Math.PI / 2 }
const HELD_LONGER_MS = 2_000

const isFull = ({ needs }: Home, now: number) =>
  needLevel('food', needs.food, now) > FULL_LEVEL - 25

export async function rememberDeed(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  deed: rules.Deed,
): Promise<void> {
  const now = Date.now()
  await patchHousehold(
    ctx,
    { _id: householdId },
    'favourite',
    'anger',
    (house) => ({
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
    }),
  )
}

export const view = homeView((home, userId) => {
  return rules.eveningFor(home.favourite ?? {}, userId)
})
export const current = homeQuery(view)

export async function bothOnSofa(
  ctx: MutationCtx,
  household: Household<'players'>,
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

export const gather = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireHome(ctx, 'bath', 'favourite', 'care')
    const now = Date.now()
    const { favourite } = household
    const { at } = petPlace(household)
    if (!rules.isTimeForSofa(favourite)) return false
    if ((favourite?.pickingUntil ?? 0) > now) return true
    if ((at !== 'flat' && at !== 'lap') || washOf(household, now)) return false
    if ((household.care?.held?.until ?? 0) > now) return false
    if (!(await bothOnSofa(ctx, household))) return false
    const until = now + rules.MAKES_UP_ITS_MIND_MS
    await patchHousehold(
      ctx,
      household,
      'favourite',
      'care',
      ({ favourite: before, care }) => ({
        petAt: { at: 'flat' },
        favourite: { ...before, pickingUntil: until },
        care: {
          ...care,
          crossUntil: undefined,
          held: { ...FRONT_OF_SOFA, until: until + HELD_LONGER_MS },
        },
      }),
    )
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
    const household = await getHousehold(
      ctx,
      householdId,
      'players',
      'police',
      'death',
      'doner',
      'favourite',
      'driving',
      'heidepark',
      'benefits',
      'family',
      'offices',
      'tiergarten',
      'people',
      'trouble',
    )
    if (!household || household.favourite?.pickingUntil !== until) return null
    const now = Date.now()
    const players = await bothOnSofa(ctx, household)
    if (!players || petPlace(household).at !== 'flat') {
      await patchHousehold(
        ctx,
        household,
        'favourite',
        'care',
        ({ favourite, care }) => ({
          favourite: { ...favourite, pickingUntil: undefined },
          care: { ...care, held: undefined },
        }),
      )
      return null
    }
    const brings = nextArrival(household)
    const picked = {
      ...rules.pickFavourite(household.favourite, players, now, Math.random),
      brings,
    }
    const loser = players.find((id) => id !== picked.winner)!
    await patchHousehold(
      ctx,
      household,
      'favourite',
      'care',
      'anger',
      ({ favourite, care, anger }) => ({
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
      }),
    )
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
    const household = await getHousehold(
      ctx,
      householdId,
      'players',
      'police',
      'death',
      'doner',
      'favourite',
      'driving',
      'heidepark',
      'benefits',
      'family',
      'offices',
      'tiergarten',
      'people',
      'trouble',
    )
    await patchHousehold(
      ctx,
      { _id: householdId },
      'favourite',
      ({ favourite }) => ({
        favourite: favourite && rules.withoutLeaver(favourite, userId),
      }),
    )
    return { arrived: household ? arrivedIn(household) : [] }
  },
  movedIn: async (ctx, { householdId }, kept) => {
    const { arrived = [] } = kept ?? {}
    if (arrived.length === 0) return
    await patchHousehold(
      ctx,
      { _id: householdId },
      'favourite',
      ({ favourite }) => ({
        favourite: {
          ...favourite,
          arrived: [...new Set([...(favourite?.arrived ?? []), ...arrived])],
        },
      }),
    )
  },
}
