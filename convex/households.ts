import { getAuthUserId } from '@convex-dev/auth/server'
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
import { blobLook, lookValidator } from './lib/look'
import { isAd, renamedValidator, sillyPetName } from './lib/names'
import { begunIn } from './lib/parked'
import { findPetLook } from './lib/petLooks'
import {
  findByCode,
  moveIn,
  moveOut,
  unusedJoinCode,
  usersIn,
} from './lib/residents'
import { rollTastes } from './lib/tastes'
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
  // Control and invisible characters could make an empty or misleading name.
  if (/\p{C}/u.test(name)) throw new ConvexError('Use plain letters.')
  return name
}

export const create = mutation({
  // `look` is optional so that an older page can still adopt a cat.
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
      joinCode: await unusedJoinCode(ctx),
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

/**
 * What an invite link shows before anyone joins. Works signed out, so names are
 * only returned while there is a free place.
 */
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
    return {
      status: 'open' as const,
      petName: household.petName,
      look: findPetLook(household.look).id,
      hostName: players[0]?.name ?? 'Someone',
    }
  },
})

/**
 * Moves the caller in with whoever sent the invite. Someone who already has a
 * flat has to say so with `leaveCurrent`; both moves happen or neither does.
 */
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
    if (user.householdId) {
      if (!args.leaveCurrent)
        throw new ConvexError('You already live somewhere.')
      const old = await ctx.db.get('households', user.householdId)
      if (old) await moveOut(ctx, user, old)
    }
    const { name, isRenamed } = await moveIn(ctx, user, household)
    // Whoever was already playing does not arrive with their next check-in.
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

export const leave = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    await moveOut(ctx, user, household)
    return null
  },
})

/** Deletes the diary of a flat that nobody lives in any more, bit by bit. */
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
  /** Parked features that are not finished yet. */
  begun: v.array(v.string()),
  /** What the evenings have brought so far. See lib/arrivals.ts. */
  arrived: v.array(v.string()),
  /** The last of it, until somebody has tried it. */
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

/** The flat itself, minus the pet's secret tastes. */
export async function houseOf(
  ctx: QueryCtx,
  house: Doc<'households'>,
): Promise<Infer<typeof houseValidator>> {
  const players = await usersIn(ctx, house._id)
  const { lovedFood, okayFoods, lovedToy } = house.tastes
  return {
    _id: house._id,
    joinCode: house.joinCode,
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
    players: players.map((player) => ({
      _id: player._id,
      name: player.name ?? 'Someone',
      online: player.online ?? false,
      shift: player.shift ?? null,
      look: blobLook(player.look),
    })),
  }
}

/** Null without a house. For pages from before `game.current`. */
export const current = query({
  args: {},
  returns: v.union(v.null(), houseValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    const house =
      user &&
      user.householdId &&
      (await ctx.db.get('households', user.householdId))
    return house ? await houseOf(ctx, house) : null
  },
})

export const diary = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id('events'),
      _creationTime: v.number(),
      text: v.string(),
      money: v.optional(v.number()),
    }),
  ),
  handler: async (ctx) => {
    const { household } = await requireResident(ctx)
    const events = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) => q.eq('householdId', household._id))
      .order('desc')
      .take(40)
    return events.map(({ _id, _creationTime, text, money }) => ({
      _id,
      _creationTime,
      text,
      money,
    }))
  },
})
