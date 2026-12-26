import { getAuthUserId } from '@convex-dev/auth/server'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { arrive } from './presence'
import { requireHousehold, requireResident, requireUser } from './lib/access'
import { arrivedIn, freshIn } from './lib/arrivals'
import { MAX_PLAYERS, STARTING_NEEDS, STARTING_WALLET } from './lib/catalog'
import { internalMutation, mutation, query } from './lib/functions'
import { logEvent, scheduleNeedAlarm } from './lib/house'
import { isExpired } from './lib/joinCode'
import { isAd, sillyPetName } from './lib/names'
import { begunIn } from './lib/parked'
import { findPetLook } from './lib/petLooks'
import { select } from './lib/select'
import { findByCode, freshJoinCode, moveIn, moveOut } from './lib/residents'
import { rollTastes } from './lib/tastes'
import {
  lookOf,
  messagesVisibleFrom,
  playersIn,
  userOf,
  usersIn,
} from './lib/users'
import { getHousehold, patchHousehold } from './lib/household'
import type { Household } from './lib/household'

function cleanPetName(raw: string): string {
  const name = raw.trim()
  if (name.length < 1 || name.length > 20) {
    throw new ConvexError('Pick a pet name between 1 and 20 characters.')
  }
  if (/\p{C}/u.test(name)) throw new ConvexError('Use plain letters.')
  return name
}

export const create = mutation({
  args: { petName: v.string(), look: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (user.householdId) throw new ConvexError('You already live in a house.')
    const wanted = cleanPetName(args.petName)
    const petName = isAd(wanted) ? sillyPetName(Math.random) : wanted
    const look = findPetLook(args.look)
    if (args.look && look.id !== args.look)
      throw new ConvexError('That pet is not here any more.')
    const now = Date.now()
    const householdId = await ctx.db.insert('households', {
      ...(await freshJoinCode(ctx)),
      species: look.species,
      look: look.id,
      petName,
      wallet: STARTING_WALLET,
      wasted: 0,
      needs: {
        food: { level: STARTING_NEEDS.food, at: now },
        fun: { level: STARTING_NEEDS.fun, at: now },
      },
      tastes: rollTastes(Math.random),
      learned: [],
      inventory: {},
      boxes: 0,
      deliveries: [],
      clock: {},
    })
    const household = (await getHousehold(ctx, householdId))!
    const { name, isRenamed } = await moveIn(ctx, user, household)
    await arrive(ctx, user._id, { wasEmpty: true })
    await scheduleNeedAlarm(ctx, householdId, 'food', household.needs.food)
    await scheduleNeedAlarm(ctx, householdId, 'fun', household.needs.fun)
    await logEvent(
      ctx,
      householdId,
      `${name} adopted ${petName}, who is already unimpressed.`,
      { kind: 'home', by: user._id },
    )
    return {
      ...(isRenamed && { player: name }),
      ...(petName !== wanted && { pet: petName }),
    }
  },
})

export const invite = query({
  args: { joinCode: v.string() },
  handler: async (ctx, args) => {
    const household = await findByCode(ctx, args.joinCode)
    if (!household) return { status: 'missing' as const }
    const userId = await getAuthUserId(ctx)
    const players = await usersIn(ctx, household._id)
    if (players.some((player) => player._id === userId))
      return { status: 'yours' as const }
    if (players.length >= MAX_PLAYERS) return { status: 'full' as const }
    if (!household.joinCodeExpiresAt) return { status: 'expired' as const }
    return {
      status: 'open' as const,
      petName: household.petName,
      look: findPetLook(household.look).id,
      hostName: players[0]?.name ?? 'Someone',
    }
  },
})

export const join = mutation({
  args: { joinCode: v.string(), leaveCurrent: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const household = await findByCode(ctx, args.joinCode)
    if (!household)
      throw new ConvexError('That invite does not work. Ask for a new one.')
    if (user.householdId === household._id) return {}
    const players = await usersIn(ctx, household._id)
    if (players.length >= MAX_PLAYERS)
      throw new ConvexError('Two people already live there.')
    if (isExpired(household.joinCodeExpiresAt, Date.now()))
      throw new ConvexError('That invite has expired. Ask for a new one.')
    if (user.householdId) {
      if (!args.leaveCurrent)
        throw new ConvexError('You already live somewhere.')
      const old = await getHousehold(ctx, user.householdId)
      if (old) await moveOut(ctx, user, old)
    }
    const { name, isRenamed } = await moveIn(ctx, user, household)
    await arrive(ctx, user._id, { wasEmpty: true })
    await logEvent(
      ctx,
      household._id,
      `${name} moved in. ${household.petName} sniffed their shoes.`,
      { kind: 'home', by: user._id },
    )
    return isRenamed ? { player: name } : {}
  },
})

export const renewCode = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireResident(ctx)
    const players = await usersIn(ctx, household._id)
    if (players.length >= MAX_PLAYERS)
      throw new ConvexError('Two people already live here.')
    await patchHousehold(ctx, household, await freshJoinCode(ctx))
    return null
  },
})

export const expireCode = internalMutation({
  args: { joinCode: v.string() },
  returns: v.null(),
  handler: async (ctx, { joinCode }) => {
    const household = await findByCode(ctx, joinCode)
    if (household)
      await patchHousehold(ctx, household, {
        joinCodeExpiresAt: undefined,
      })
    return null
  },
})

export const leave = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    await moveOut(ctx, user, household)
    return null
  },
})

export const clearDiary = internalMutation({
  args: { householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, { householdId }) => {
    const events = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
      .take(200)
    for (const event of events) await ctx.db.delete('events', event._id)
    if (events.length === 200) {
      await ctx.scheduler.runAfter(0, internal.households.clearDiary, {
        householdId,
      })
    }
    return null
  },
})

export async function houseOf(
  ctx: QueryCtx,
  house: Household<
    | 'benefits'
    | 'death'
    | 'doner'
    | 'driving'
    | 'family'
    | 'favourite'
    | 'heidepark'
    | 'insurance'
    | 'offices'
    | 'people'
    | 'players'
    | 'police'
    | 'tiergarten'
    | 'trouble'
  >,
) {
  const players = await playersIn(ctx, house._id)
  const { lovedFood, okayFoods, lovedToy } = house.tastes
  return {
    ...select(house, [
      '_id',
      'joinCode',
      'species',
      'petName',
      'wallet',
      'wasted',
      'needs',
      'inventory',
      'boxes',
      'deliveries',
    ]),
    joinCodeExpiresAt: house.joinCodeExpiresAt ?? null,
    look: findPetLook(house.look).id,
    learned: house.learned.map((itemId) => ({
      itemId,
      verdict:
        itemId === lovedFood || itemId === lovedToy
          ? ('loves' as const)
          : okayFoods.includes(itemId)
            ? ('okay' as const)
            : ('no' as const),
    })),
    floorBox: house.floorBox ?? null,
    lastReaction: house.lastReaction ?? null,
    building: house.building ?? null,
    flat: house.flat ?? null,
    bell: house.bell ?? null,
    boxOnMat: house.mat !== undefined,
    begun: begunIn(house),
    arrived: arrivedIn(house),
    fresh: freshIn(house),
    players: await Promise.all(
      players.map(async ({ _id, name, online, shift }) => ({
        _id,
        name: name ?? 'Someone',
        online,
        shift: shift ?? null,
        look: await lookOf(ctx, _id),
      })),
    ),
  }
}

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    const house =
      user &&
      user.householdId &&
      (await getHousehold(
        ctx,
        user.householdId,
        'death',
        'doner',
        'insurance',
        'players',
        'police',
        'driving',
        'favourite',
        'heidepark',
        'benefits',
        'family',
        'offices',
        'tiergarten',
        'people',
        'trouble',
      ))
    return house ? await houseOf(ctx, house) : null
  },
})

const entryOf = (event: Doc<'events'>) =>
  select(event, ['_id', '_creationTime', 'text', 'money', 'kind'])

export const diaryPages = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const { user, household } = await requireResident(ctx)
    const since = await messagesVisibleFrom(ctx, user._id)
    const result = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) =>
        q.eq('householdId', household._id).gte('_creationTime', since),
      )
      .order('desc')
      .paginate(paginationOpts)
    return { ...result, page: result.page.map(entryOf) }
  },
})

export const diary = query({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireResident(ctx)
    const events = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) => q.eq('householdId', household._id))
      .order('desc')
      .take(40)
    return events.map(entryOf)
  },
})
