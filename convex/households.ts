import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { components } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHousehold, requireUser } from './lib/access'
import { FOODS, MAX_PLAYERS, STARTING_WALLET, TOYS } from './lib/catalog'
import { logEvent, scheduleNeedAlarm } from './lib/house'
import {
  deliveryValidator,
  needValidator,
  reactionValidator,
  shiftValidator,
  speciesValidator,
} from './schema'
import { wastedRanking } from './stats'

// No 0/O, 1/I/L, so a code can be read out loud.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function pick<T>(list: ReadonlyArray<T>): T {
  return list[Math.floor(Math.random() * list.length)]
}

async function unusedJoinCode(ctx: MutationCtx): Promise<string> {
  for (;;) {
    const code = Array.from({ length: 6 }, () => pick([...CODE_ALPHABET])).join(
      '',
    )
    const taken = await ctx.db
      .query('households')
      .withIndex('by_joinCode', (q) => q.eq('joinCode', code))
      .first()
    if (!taken) return code
  }
}

function rollTastes(): Doc<'households'>['tastes'] {
  // One of the two cheapest foods is always at least okay, so a broke house
  // can never get stuck with a pet that eats nothing it can afford.
  const [cheapA, cheapB] = FOODS
  const safe = pick([cheapA, cheapB]).id
  const lovedFood = pick(FOODS).id
  const others = FOODS.map((food) => food.id).filter(
    (id) => id !== lovedFood && id !== safe,
  )
  return {
    lovedFood,
    okayFoods: [safe, pick(others)].filter((id) => id !== lovedFood),
    lovedToy: pick(TOYS).id,
  }
}

/** Puts the caller in a house and returns the name the house will see. */
async function moveIn(
  ctx: MutationCtx,
  user: Doc<'users'>,
  householdId: Id<'households'>,
) {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    {
      userId: user._id,
    },
  )
  const name = username ?? 'Someone'
  await ctx.db.patch('users', user._id, { name, householdId })
  return name
}

function cleanPetName(raw: string): string {
  const name = raw.trim()
  if (name.length < 1 || name.length > 20) {
    throw new ConvexError('Pick a pet name between 1 and 20 characters.')
  }
  return name
}

export const create = mutation({
  args: { petName: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (user.householdId) throw new ConvexError('You already live in a house.')
    const petName = cleanPetName(args.petName)
    const now = Date.now()
    const householdId = await ctx.db.insert('households', {
      joinCode: await unusedJoinCode(ctx),
      species: 'cat',
      petName,
      wallet: STARTING_WALLET,
      wasted: 0,
      needs: { food: { level: 45, at: now }, fun: { level: 50, at: now } },
      tastes: rollTastes(),
      learned: [],
      inventory: {},
      boxes: 0,
      deliveries: [],
    })
    const household = (await ctx.db.get('households', householdId))!
    await wastedRanking.insert(ctx, household)
    const name = await moveIn(ctx, user, householdId)
    await scheduleNeedAlarm(ctx, householdId, 'food', household.needs.food)
    await scheduleNeedAlarm(ctx, householdId, 'fun', household.needs.fun)
    await logEvent(
      ctx,
      householdId,
      `${name} adopted ${petName}, who is already unimpressed.`,
    )
    return null
  },
})

export const join = mutation({
  args: { joinCode: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (user.householdId) throw new ConvexError('You already live in a house.')
    const household = await ctx.db
      .query('households')
      .withIndex('by_joinCode', (q) =>
        q.eq('joinCode', args.joinCode.trim().toUpperCase()),
      )
      .unique()
    if (!household)
      throw new ConvexError(
        'No house has that code. Check it with your partner.',
      )
    const players = await ctx.db
      .query('users')
      .withIndex('by_householdId', (q) => q.eq('householdId', household._id))
      .take(MAX_PLAYERS)
    if (players.length >= MAX_PLAYERS)
      throw new ConvexError('That house is full.')
    const name = await moveIn(ctx, user, household._id)
    await logEvent(
      ctx,
      household._id,
      `${name} moved in. ${household.petName} sniffed their shoes.`,
    )
    return null
  },
})

export const leave = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHousehold(ctx)
    await ctx.db.patch('users', user._id, {
      householdId: undefined,
      shift: undefined,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} moved out. ${household.petName} took their pillow.`,
    )
    return null
  },
})

/** Everything on screen, minus the pet's secret tastes. Null without a house. */
export const current = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id('households'),
      joinCode: v.string(),
      species: speciesValidator,
      petName: v.string(),
      wallet: v.number(),
      wasted: v.number(),
      needs: v.object({ food: needValidator, fun: needValidator }),
      learned: v.array(
        v.object({
          itemId: v.string(),
          verdict: v.union(
            v.literal('loves'),
            v.literal('okay'),
            v.literal('no'),
          ),
        }),
      ),
      inventory: v.record(v.string(), v.number()),
      boxes: v.number(),
      deliveries: v.array(deliveryValidator),
      lastReaction: v.union(v.null(), reactionValidator),
      players: v.array(
        v.object({
          _id: v.id('users'),
          name: v.string(),
          shift: v.union(v.null(), shiftValidator),
        }),
      ),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    const house =
      user &&
      user.householdId &&
      (await ctx.db.get('households', user.householdId))
    if (!house) return null
    const players = await ctx.db
      .query('users')
      .withIndex('by_householdId', (q) => q.eq('householdId', house._id))
      .take(MAX_PLAYERS)
    const { lovedFood, okayFoods, lovedToy } = house.tastes
    return {
      _id: house._id,
      joinCode: house.joinCode,
      species: house.species,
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
      deliveries: house.deliveries,
      lastReaction: house.lastReaction ?? null,
      players: players.map((player) => ({
        _id: player._id,
        name: player.name ?? 'Someone',
        shift: player.shift ?? null,
      })),
    }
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
    const { household } = await requireHousehold(ctx)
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
