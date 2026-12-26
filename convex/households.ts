import { getAuthUserId } from '@convex-dev/auth/server'
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { arrive } from './presence'
import { requireHousehold, requireResident, requireUser } from './lib/access'
import { arrivedIn, freshIn } from './lib/arrivals'
import { boxValidator } from './lib/box'
import { MAX_PLAYERS, STARTING_NEEDS, STARTING_WALLET } from './lib/catalog'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, scheduleNeedAlarm } from './lib/house'
import { isExpired } from './lib/joinCode'
import { lookValidator } from './lib/look'
import { isAd, renamedValidator, sillyPetName } from './lib/names'
import { begunIn } from './lib/parked'
import { findPetLook } from './lib/petLooks'
import { findByCode, freshJoinCode, moveIn, moveOut } from './lib/residents'
import { rollTastes } from './lib/tastes'
import {
  lookOf,
  messagesVisibleFrom,
  playersIn,
  userOf,
  usersIn,
} from './lib/users'
import {
  bellValidator,
  deliveryValidator,
  needValidator,
  reactionValidator,
  shiftValidator,
  speciesValidator,
} from './schema'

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
  returns: renamedValidator,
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
    const household = (await ctx.db.get('households', householdId))!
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
  returns: v.union(
    v.object({
      status: v.literal('open'),
      petName: v.string(),
      look: v.string(),
      hostName: v.string(),
    }),
    v.object({
      status: v.union(
        v.literal('full'),
        v.literal('expired'),
        v.literal('yours'),
        v.literal('missing'),
      ),
    }),
  ),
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
  returns: renamedValidator,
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
      const old = await ctx.db.get('households', user.householdId)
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
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireResident(ctx)
    const players = await usersIn(ctx, household._id)
    if (players.length >= MAX_PLAYERS)
      throw new ConvexError('Two people already live here.')
    await ctx.db.patch('households', household._id, await freshJoinCode(ctx))
    return null
  },
})

export const expireCode = internalMutation({
  args: { joinCode: v.string() },
  returns: v.null(),
  handler: async (ctx, { joinCode }) => {
    const household = await findByCode(ctx, joinCode)
    if (household)
      await ctx.db.patch('households', household._id, {
        joinCodeExpiresAt: undefined,
      })
    return null
  },
})

export const leave = mutation({
  args: {},
  returns: v.null(),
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

export const houseValidator = v.object({
  _id: v.id('households'),
  joinCode: v.string(),
  joinCodeExpiresAt: v.union(v.null(), v.number()),
  species: speciesValidator,
  look: v.string(),
  petName: v.string(),
  wallet: v.number(),
  wasted: v.number(),
  needs: v.object({ food: needValidator, fun: needValidator }),
  learned: v.array(
    v.object({
      itemId: v.string(),
      verdict: v.union(v.literal('loves'), v.literal('okay'), v.literal('no')),
    }),
  ),
  inventory: v.record(v.string(), v.number()),
  boxes: v.number(),
  floorBox: v.union(v.null(), boxValidator),
  deliveries: v.array(deliveryValidator),
  lastReaction: v.union(v.null(), reactionValidator),
  building: v.union(v.null(), v.number()),
  flat: v.union(v.null(), v.number()),
  bell: v.union(v.null(), bellValidator),
  boxOnMat: v.boolean(),
  begun: v.array(v.string()),
  arrived: v.array(v.string()),
  fresh: v.union(v.null(), v.string()),
  players: v.array(
    v.object({
      _id: v.id('users'),
      name: v.string(),
      online: v.boolean(),
      shift: v.union(v.null(), shiftValidator),
      look: v.union(v.null(), lookValidator),
    }),
  ),
})

export async function houseOf(
  ctx: QueryCtx,
  house: Doc<'households'>,
): Promise<Infer<typeof houseValidator>> {
  const players = await playersIn(ctx, house._id)
  const { lovedFood, okayFoods, lovedToy } = house.tastes
  return {
    _id: house._id,
    joinCode: house.joinCode,
    joinCodeExpiresAt: house.joinCodeExpiresAt ?? null,
    species: house.species,
    look: findPetLook(house.look).id,
    petName: house.petName,
    wallet: house.wallet,
    wasted: house.wasted,
    needs: house.needs,
    learned: house.learned.map((itemId) => ({
      itemId,
      verdict:
        itemId === lovedFood || itemId === lovedToy
          ? ('loves' as const)
          : okayFoods.includes(itemId)
            ? ('okay' as const)
            : ('no' as const),
    })),
    inventory: house.inventory,
    boxes: house.boxes,
    floorBox: house.floorBox ?? null,
    deliveries: house.deliveries,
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
  returns: v.union(v.null(), houseValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    const house =
      user &&
      user.householdId &&
      (await ctx.db.get('households', user.householdId))
    return house ? await houseOf(ctx, house) : null
  },
})

const entryValidator = v.object({
  _id: v.id('events'),
  _creationTime: v.number(),
  text: v.string(),
  money: v.optional(v.number()),
  kind: v.optional(v.string()),
})

const entryOf = ({
  _id,
  _creationTime,
  text,
  money,
  kind,
}: Doc<'events'>): Infer<typeof entryValidator> => ({
  _id,
  _creationTime,
  text,
  money,
  kind,
})

export const diaryPages = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(entryValidator),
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
  returns: v.array(entryValidator),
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
