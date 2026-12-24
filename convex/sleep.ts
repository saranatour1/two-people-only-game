import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { query } from './_generated/server'
import { annoyPartner } from './anger'
import { requireHome, requireHousehold } from './lib/access'
import { arrivedIn, isHere } from './lib/arrivals'
import { MAX_BOXES } from './lib/catalog'
import { doingOf } from './lib/doing'
import { CAR_DOOR_REACH_M as CAR_DOOR } from './lib/driving'
import type { Hooks, Resident } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { carAt } from './driving'
import { heal, patchPlayer } from './lib/players'
import { KINDS, isKind } from './lib/rental'
import { usersIn } from './lib/residents'
import type { Sleeper } from './lib/sleep'
import * as rules from './lib/sleep'
import { BEGIN_MS } from './lib/sleepwalk'
import { seenUntilOf } from './lib/whereabouts'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

/** Changes one player's part from what is stored now, and nobody else's. */
export async function patchSleeper(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  change: Partial<Sleeper>,
) {
  await patchHousehold(ctx, { _id: householdId }, ({ sleep }) => ({
    sleep: {
      ...sleep,
      players: {
        ...sleep?.players,
        [userId]: { ...sleep?.players?.[userId], ...change },
      },
    },
  }))
}

const energyOf = (
  household: Doc<'households'>,
  userId: Id<'users'>,
  now: number,
) =>
  rules.energyLevel(
    household.sleep?.players?.[userId]?.energy,
    household.players?.[userId]?.asleepSince,
    now,
  )

export const hooks: Hooks<'sleep'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return undefined
    const energy = energyOf(household, userId, Date.now())
    const { habits } = household.sleep?.players?.[userId] ?? {}
    await patchHousehold(ctx, household, ({ sleep }) => {
      const { [userId]: _, ...players } = sleep?.players ?? {}
      return { sleep: { ...sleep, players } }
    })
    return { energy, habits }
  },
  movedIn: async (ctx, who, kept) => {
    await patchSleeper(ctx, who, {
      energy: { level: kept?.energy ?? rules.MAX_ENERGY, at: Date.now() },
      habits: kept?.habits,
    })
  },
}

export async function lieDown(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
) {
  const who = { userId: user._id, householdId: household._id }
  const now = Date.now()
  // Energy from before it was stored starts counting here.
  const { energy, habits } = household.sleep?.players?.[user._id] ?? {}
  await patchPlayer(ctx, user._id, { asleepSince: now })
  await patchSleeper(ctx, who, {
    energy: energy ?? { level: rules.MAX_ENERGY, at: now },
    found: [],
    night: undefined,
  })
  if (Object.values(habits ?? {}).includes(true))
    await ctx.scheduler.runAt(now + BEGIN_MS, internal.sleepwalk.begin, {
      ...who,
      since: now,
    })
  await logEvent(ctx, household._id, `${user.name ?? 'Someone'} fell asleep.`, {
    kind: 'sleep',
    by: user._id,
  })
}

/**
 * Ends someone's sleep and gives them the rest they got. Every feature that
 * wakes a player calls this. Returns false if they were not asleep.
 */
export async function wakeUp(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
): Promise<boolean> {
  const household = await ctx.db.get('households', householdId)
  const from = household?.players?.[userId]?.asleepSince
  if (!household || !from) return false
  const now = Date.now()
  const energy = energyOf(household, userId, now)
  const before = energyOf(household, userId, from)
  await patchPlayer(ctx, userId, { asleepSince: undefined })
  await patchSleeper(
    ctx,
    { userId, householdId },
    {
      energy: { level: energy, at: now },
      slept: { from, to: now },
      found: [],
      night: undefined,
    },
  )
  await heal(
    ctx,
    userId,
    Math.round(((energy - before) / rules.MAX_ENERGY) * rules.HEALTH_PER_NIGHT),
  )
  // Someone who is not there goes back to bed when they can.
  const user = await ctx.db.get('users', userId)
  if (!user || user.online) return true
  const seenUntil = await seenUntilOf(ctx, user)
  if (seenUntil !== undefined)
    await ctx.scheduler.runAt(
      now + rules.PUT_TO_BED_AFTER_MS,
      internal.sleep.bedtime,
      {
        userId,
        seenUntil,
      },
    )
  return true
}

/** Makes someone fully rested from `at` on, wherever they got their sleep. */
export const rest = (ctx: MutationCtx, who: Resident, at: number) =>
  patchSleeper(ctx, who, { energy: { level: rules.MAX_ENERGY, at } })

/** Wakes somebody up a little, as coffee does. */
export async function refresh(
  ctx: MutationCtx,
  who: Resident,
  by: number,
): Promise<void> {
  const household = await ctx.db.get('households', who.householdId)
  if (!household) return
  const now = Date.now()
  const level = energyOf(household, who.userId, now) + by
  await patchSleeper(ctx, who, {
    energy: { level: Math.min(rules.MAX_ENERGY, level), at: now },
  })
}

export const goToBed = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    await lieDown(ctx, user, household)
    return null
  },
})

export const wake = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    // Someone else may have been faster.
    await wakeUp(ctx, { userId: user._id, householdId: household._id })
    return null
  },
})

/** Not popular with whoever is asleep. */
export const wakePartner = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const partner = (await usersIn(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    if (!partner) return null
    const since = household.players?.[partner._id]?.asleepSince
    if (doingOf(partner, household, Date.now()).state !== 'asleep' || !since)
      return null
    const theirs = partner.name ?? 'Someone'
    if (!partner.online)
      throw new ConvexError(`${theirs} is fast asleep. Nothing helps.`)
    await wakeUp(ctx, { userId: partner._id, householdId: household._id })
    const minutes = Math.floor((Date.now() - since) / 60_000)
    await logEvent(
      ctx,
      household._id,
      `${name} woke ${theirs} ${minutes < 1 ? 'right away' : minutes === 1 ? 'after a minute' : `after ${minutes} minutes`}.`,
      { kind: 'woken', by: user._id },
    )
    await annoyPartner(ctx, user._id, { kind: 'woke' })
    return null
  },
})

/**
 * Puts someone to bed who closed the game. `seenUntil` belongs to the visit that
 * ended: whoever came back since then has a later one.
 */
export const bedtime = internalMutation({
  args: { userId: v.id('users'), seenUntil: v.number() },
  returns: v.null(),
  handler: async (ctx, { userId, seenUntil }) => {
    const user = await ctx.db.get('users', userId)
    if (!user || user.online) return null
    if ((await seenUntilOf(ctx, user)) !== seenUntil) return null
    const household =
      user.householdId && (await ctx.db.get('households', user.householdId))
    if (!household) return null
    const now = Date.now()
    const { state, until } = doingOf(user, household, now)
    if (state === 'free') await lieDown(ctx, user, household)
    // Work, jail and death come first, and all of them end.
    else if (until !== null)
      await ctx.scheduler.runAt(
        Math.max(until, now) + 60_000,
        internal.sleep.bedtime,
        { userId, seenUntil },
      )
    return null
  },
})

/** Home, free, and close enough to something in town. */
async function requireNear(ctx: MutationCtx, at: { x: number; z: number }) {
  const caller = await requireHome(ctx)
  const { spot } = caller.user
  if (spot?.place !== 'town' || !rules.isNear(spot, at))
    throw new ConvexError('Get a bit closer.')
  return caller
}

type Caller = Pick<
  Awaited<ReturnType<typeof requireHome>>['user'],
  '_id' | 'spot'
>
/** Puts bottles in somebody's bag, or says that it is full. Returns the bag. */
export async function gather(
  ctx: MutationCtx,
  household: Doc<'households'>,
  { _id: userId, spot }: Caller,
  bottles: ReadonlyArray<rules.BottleId>,
): Promise<rules.Bag> {
  const { bag } = household.sleep?.players?.[userId] ?? {}
  const move = spot?.gesture?.id
  const room = rules.roomOn(move)
  if (rules.count(bag) >= room)
    throw new ConvexError(
      isKind(move)
        ? `The ${KINDS[move].name.toLowerCase()} is full. Off to the machine.`
        : isHere(arrivedIn(household), 'driving')
          ? 'The huge bag is full. Get Grandma’s car, a bike or a scooter.'
          : 'The huge bag is full. Rent a bike or a scooter to take more.',
    )
  const next = rules.intoBag(bag, bottles, room)
  await patchSleeper(ctx, { userId, householdId: household._id }, { bag: next })
  return next
}

export const collect = mutation({
  args: { spot: v.number() },
  returns: v.object({ picked: v.number(), dropped: v.number() }),
  handler: async (ctx, args) => {
    const at = rules.BOTTLE_SPOTS[args.spot]
    if (!at) throw new ConvexError('There is nothing there.')
    const { user, household } = await requireNear(ctx, at)
    const now = Date.now()
    const { sleep } = household
    const key = String(args.spot)
    const bottles = rules.bottlesAt(args.spot, sleep?.emptyUntil?.[key], now)
    if (bottles.length === 0) throw new ConvexError('Someone was faster.')
    const { bag } = sleep?.players?.[user._id] ?? {}
    const clumsy =
      rules.isTired(energyOf(household, user._id, now)) &&
      Math.random() < rules.DROP_CHANCE
    const picked = clumsy ? bottles.slice(1) : bottles
    const next = await gather(ctx, household, user, picked)
    await patchHousehold(ctx, household, ({ sleep }) => ({
      sleep: {
        ...sleep,
        emptyUntil: { ...sleep?.emptyUntil, [key]: now + rules.REFILL_MS },
      },
    }))
    return {
      picked: rules.count(next) - rules.count(bag),
      dropped: bottles.length - picked.length,
    }
  },
})

/** Puts the bottles from your bag in Grandma's car. */
export const loadCar = mutation({
  args: {},
  returns: v.object({ loaded: v.number(), left: v.number() }),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const car = await carAt(ctx, household, Date.now())
    const { spot } = user
    if (
      !isHere(arrivedIn(household), 'driving') ||
      spot?.place !== 'town' ||
      !rules.isNear(spot, car, CAR_DOOR)
    )
      throw new ConvexError('You are too far from the car.')
    const { sleep } = household
    const { bag } = sleep?.players?.[user._id] ?? {}
    const had = rules.count(bag)
    if (had === 0) throw new ConvexError('Your bag is empty.')
    const { left, trunk } = rules.intoTrunk(bag, sleep?.trunk)
    const loaded = had - rules.count(left)
    if (loaded === 0)
      throw new ConvexError('The car is full. Drive it to the machine.')
    await patchHousehold(ctx, household, { sleep: { ...sleep, trunk } })
    await patchSleeper(
      ctx,
      { userId: user._id, householdId: household._id },
      { bag: left },
    )
    return { loaded, left: had - loaded }
  },
})

/** Returns what is in your bag, and in the car if it stands close by. */
export const cashIn = mutation({
  args: {},
  returns: v.object({ cents: v.number(), left: v.number() }),
  handler: async (ctx) => {
    const { user, household, name } = await requireNear(
      ctx,
      rules.BOTTLE_MACHINE,
    )
    const { sleep } = household
    const { bag } = sleep?.players?.[user._id] ?? {}
    const now = Date.now()
    const isCarHere =
      rules.count(sleep?.trunk) > 0 &&
      rules.isNear(
        await carAt(ctx, household, now),
        rules.BOTTLE_MACHINE,
        rules.CAR_REACH_M,
      )
    const had = rules.count(bag) + (isCarHere ? rules.count(sleep?.trunk) : 0)
    if (had === 0) throw new ConvexError('Your bag is empty.')
    const mine = rules.cashIn(bag, {
      change: sleep?.change,
      paid: sleep?.paid,
      now,
    })
    const { change, paid, ...cars } = rules.cashIn(
      isCarHere ? sleep?.trunk : undefined,
      { change: mine.change, paid: mine.paid, now },
    )
    const cents = mine.cents + cars.cents
    const euros = mine.euros + cars.euros
    if (cents === 0)
      throw new ConvexError('The machine is full. Try again tomorrow.')
    await patchHousehold(ctx, household, {
      wallet: household.wallet + euros,
      sleep: { ...sleep, change, paid, ...(isCarHere && { trunk: cars.left }) },
    })
    await patchSleeper(
      ctx,
      { userId: user._id, householdId: household._id },
      { bag: mine.left },
    )
    const left = rules.count(mine.left) + rules.count(cars.left)
    const returned = had - left
    await logEvent(
      ctx,
      household._id,
      `${name} returned ${returned} ${returned === 1 ? 'bottle' : 'bottles'}.`,
      { kind: 'pfand', by: user._id, ...(euros > 0 && { money: euros }) },
    )
    return { cents, left }
  },
})

/** Picks up something for the partner, who is asleep. */
export const pickUp = mutation({
  args: { number: v.number() },
  returns: v.null(),
  handler: async (ctx, { number }) => {
    const { user, household, name } = await requireHome(ctx)
    const partner = (await usersIn(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    const theirs = partner && household.sleep?.players?.[partner._id]
    const find =
      partner &&
      rules
        .findsFor(
          household.players?.[partner._id]?.asleepSince,
          theirs?.found,
          Date.now(),
        )
        .find((one) => one.number === number)
    if (!partner || !find) throw new ConvexError('It is gone.')
    await requireNear(ctx, find)
    const pile = theirs?.pile ?? []
    if (pile.length >= rules.MAX_PILE)
      throw new ConvexError('The pile by the bed is big enough.')
    await patchSleeper(
      ctx,
      { userId: partner._id, householdId: household._id },
      { found: [...(theirs?.found ?? []), number], pile: [...pile, find.kind] },
    )
    await logEvent(
      ctx,
      household._id,
      `${name} brought ${partner.name ?? 'Someone'} ${rules.FINDS[find.kind].name.replace(/^./, (first) => first.toLowerCase())}.`,
      { kind: 'find', by: user._id },
    )
    return null
  },
})

export const openPile = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { sleep } = household
    const pile = sleep?.players?.[user._id]?.pile ?? []
    if (pile.length === 0) return null
    const many = (kind: rules.FindKind) =>
      pile.filter((one) => one === kind).length
    /** What all of it does together. */
    const sum = (what: 'health' | 'energy' | 'money') =>
      pile.reduce((total, kind) => total + (rules.FINDS[kind][what] ?? 0), 0)
    const money = sum('money')
    const now = Date.now()
    await patchHousehold(ctx, household, {
      wallet: household.wallet + money,
      boxes: Math.max(
        household.boxes,
        Math.min(MAX_BOXES, household.boxes + many('box')),
      ),
      sleep: {
        ...sleep,
        gnomes: Math.min(
          rules.MAX_GNOMES,
          (sleep?.gnomes ?? 0) + many('gnome'),
        ),
      },
    })
    const level = Math.min(
      rules.MAX_ENERGY,
      energyOf(household, user._id, now) + sum('energy'),
    )
    await patchSleeper(
      ctx,
      { userId: user._id, householdId: household._id },
      { pile: [], energy: { level, at: now } },
    )
    await heal(ctx, user._id, sum('health'))
    await addTrash(
      ctx,
      household._id,
      ...(many('coffee') > 0 ? (['cup'] as const) : []),
      ...(many('rolls') > 0 ? (['breadbag'] as const) : []),
    )
    if (money > 0)
      await logEvent(ctx, household._id, 'There was money by the bed.', {
        kind: 'pile',
        by: user._id,
        money,
      })
    return null
  },
})

const amount = v.number()

/** Everything about sleeping that both players see. Never reads `users`. */
export const view = homeView({
  returns: v.object({
    players: v.record(v.id('users'), rules.sleeperValidator),
    emptyUntil: v.record(v.string(), v.number()),
    trunk: rules.bagValidator,
    change: amount,
    gnomes: amount,
  }),
  of: (home) => {
    const { sleep } = home
    return {
      players: sleep?.players ?? {},
      emptyUntil: sleep?.emptyUntil ?? {},
      trunk: sleep?.trunk ?? {},
      change: sleep?.change ?? 0,
      gnomes: sleep?.gnomes ?? 0,
    }
  },
})
export const current = homeQuery(view)

/**
 * What the partner did during your sleep, or during the last one, and what you
 * did yourself without knowing.
 */
export const meanwhile = query({
  args: { householdId: v.id('households') },
  returns: v.array(
    v.object({
      _id: v.id('events'),
      text: v.string(),
      kind: v.optional(v.string()),
      money: v.optional(v.number()),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return []
    const since = home.players?.[userId]?.asleepSince
    const last = home.sleep?.players?.[userId]?.slept
    const from = since ?? last?.from
    if (from === undefined) return []
    // Being woken is written down a moment after waking up.
    const to = since || !last ? Number.MAX_VALUE : last.to + 1_000
    const events = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) =>
        q
          .eq('householdId', householdId)
          .gt('_creationTime', from)
          .lte('_creationTime', to),
      )
      .order('desc')
      .take(100)
    return events
      .filter(
        ({ by, kind }) =>
          by &&
          (by !== userId || kind === 'sleepwalk') &&
          !QUIET.includes(kind ?? ''),
      )
      .slice(0, MAX_LINES)
      .reverse()
      .map(({ _id, text, kind, money }) => ({ _id, text, kind, money }))
  },
})
const MAX_LINES = 8
/** What they brought is in the pile, and their own bed is their business. */
const QUIET = ['sleep', 'pile', 'find']
