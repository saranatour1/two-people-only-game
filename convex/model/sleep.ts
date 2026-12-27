import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { annoyPartner } from './anger'
import { setTempo } from './clock'
import { requireHome, requireHousehold } from '../lib/access'
import { hasArrived } from '../lib/arrivals'
import { forgetBedtime, sendToBedAt } from '../lib/bedtime'
import { MAX_BOXES } from '../lib/catalog'
import { doingOf } from '../lib/doing'
import { CAR_DOOR_REACH_M as CAR_DOOR } from '../lib/driving'
import { activityOf } from '../lib/activities'
import type { Hooks, Resident } from '../lib/features'
import { internalMutation, mutation, query } from '../lib/functions'
import { FILLS } from '../lib/food'
import { logEvent } from '../lib/house'
import { carAt } from './driving'
import { feed, heal, patchPlayer } from '../lib/players'
import { KINDS, kindOf } from '../lib/rental'
import type { Sleeper } from '../lib/sleep'
import * as rules from '../lib/sleep'
import { BEGIN_MS } from '../lib/sleepwalk'
import { onlineOf } from '../lib/online'
import { addTrash } from './trash'
import { homeView } from '../lib/homeView'
import { playerOf, playersIn } from '../lib/users'
import type { User } from '../lib/users'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Spot } from '../lib/coordinates'
import type { Household } from '../lib/household'
import { without } from '../lib/select'

export async function patchSleeper(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  change: Partial<Sleeper>,
) {
  await patchHousehold(ctx, { _id: householdId }, 'sleep', ({ sleep }) => ({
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
  household: Household<'players' | 'sleep'>,
  userId: Id<'users'>,
  now: number,
  skippedMs?: number,
) =>
  rules.energyLevel(
    household.sleep?.players?.[userId]?.energy,
    household.players?.[userId]?.asleepSince,
    now,
    skippedMs,
  )

export const hooks: Hooks<'sleep'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await getHousehold(ctx, householdId, 'sleep', 'players')
    if (!household) return undefined
    const energy = energyOf(household, userId, Date.now())
    const { habits } = household.sleep?.players?.[userId] ?? {}
    await patchHousehold(ctx, household, 'sleep', ({ sleep }) => ({
      sleep: { ...sleep, players: without(sleep?.players, userId) },
    }))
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
  user: User,
  household: Household<'sleep'>,
) {
  const who = { userId: user._id, householdId: household._id }
  const now = Date.now()
  const { energy, habits } = household.sleep?.players?.[user._id] ?? {}
  await patchPlayer(ctx, user._id, { asleepSince: now })
  await patchSleeper(ctx, who, {
    energy: energy ?? { level: rules.MAX_ENERGY, at: now },
    found: [],
    night: undefined,
    skippedMs: undefined,
  })
  await setTempo(ctx, household._id)
  if (Object.values(habits ?? {}).includes(true))
    await ctx.scheduler.runAt(now + BEGIN_MS, internal.model.sleepwalk.begin, {
      ...who,
      since: now,
    })
  await logEvent(ctx, household._id, `${user.name ?? 'Someone'} fell asleep.`, {
    kind: 'sleep',
    by: user._id,
  })
}

export async function wakeUp(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
): Promise<boolean> {
  const household = await getHousehold(
    ctx,
    householdId,
    'clock',
    'players',
    'sleep',
  )
  const from = household?.players?.[userId]?.asleepSince
  if (!household || !from) return false
  const now = Date.now()
  const skippedMs = rules.skippedAsleep(
    household.sleep?.players?.[userId],
    from,
    household.clock,
    now,
  )
  const energy = energyOf(household, userId, now, skippedMs)
  const before = energyOf(household, userId, from)
  await feed(ctx, userId, 0)
  await patchPlayer(ctx, userId, { asleepSince: undefined })
  await patchSleeper(
    ctx,
    { userId, householdId },
    {
      energy: { level: energy, at: now },
      slept: { from, to: now },
      skippedMs,
      found: [],
      night: undefined,
    },
  )
  await setTempo(ctx, householdId)
  await heal(
    ctx,
    userId,
    Math.round(((energy - before) / rules.MAX_ENERGY) * rules.HEALTH_PER_NIGHT),
  )
  if (!(await onlineOf(ctx, { userId, householdId })))
    await sendToBedAt(
      ctx,
      { userId, householdId },
      now + rules.PUT_TO_BED_AFTER_MS,
    )
  return true
}

export const rest = (ctx: MutationCtx, who: Resident, at: number) =>
  patchSleeper(ctx, who, { energy: { level: rules.MAX_ENERGY, at } })

export async function refresh(
  ctx: MutationCtx,
  who: Resident,
  by: number,
): Promise<void> {
  const household = await getHousehold(ctx, who.householdId, 'players', 'sleep')
  if (!household) return
  const now = Date.now()
  const level = energyOf(household, who.userId, now) + by
  await patchSleeper(ctx, who, {
    energy: { level: Math.min(rules.MAX_ENERGY, level), at: now },
  })
}

const goToBed = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'sleep')
    await lieDown(ctx, user, household)
    return null
  },
})

const wake = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    await wakeUp(ctx, { userId: user._id, householdId: household._id })
    return null
  },
})

const wakePartner = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const partner = (await playersIn(ctx, household._id)).find(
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

export const bedtime = internalMutation({
  args: {
    userId: v.id('users'),
    at: v.optional(v.number()),
    seenUntil: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, { userId, at }) => {
    const user = await playerOf(ctx, userId)
    if (!user || user.online) return null
    const household =
      user.householdId &&
      (await getHousehold(ctx, user.householdId, 'players', 'sleep'))
    if (!household) return null
    const who = { userId, householdId: household._id }
    if ((await activityOf(ctx, 'bedtime', who))?.endsAt !== at) return null
    await forgetBedtime(ctx, who)
    const now = Date.now()
    const { state, until } = doingOf(user, household, now)
    if (state === 'free') await lieDown(ctx, user, household)
    else if (until !== null)
      await sendToBedAt(ctx, who, Math.max(until, now) + 60_000)
    return null
  },
})

async function requireNear(ctx: MutationCtx, at: { x: number; z: number }) {
  const caller = await requireHome(ctx, 'sleep', 'driving', 'favourite')
  const { spot } = caller.user
  if (spot?.place !== 'town' || !rules.isNear(spot, at))
    throw new ConvexError('Get a bit closer.')
  return caller
}

type Caller = { _id: Id<'users'>; spot?: Spot }
export async function gather(
  ctx: MutationCtx,
  household: Household<'driving' | 'favourite' | 'sleep'>,
  { _id: userId, spot }: Caller,
  bottles: ReadonlyArray<rules.BottleId>,
): Promise<rules.Bag> {
  const { bag } = household.sleep?.players?.[userId] ?? {}
  const move = spot?.gesture?.id
  const kind = kindOf(move)
  const room = rules.roomOn(move)
  if (rules.count(bag) >= room)
    throw new ConvexError(
      kind
        ? `The ${KINDS[kind].name.toLowerCase()} is full. Off to the machine.`
        : hasArrived(household, 'driving')
          ? 'The huge bag is full. Get Grandma’s car, a bike or a scooter.'
          : 'The huge bag is full. Rent a bike or a scooter to take more.',
    )
  const next = rules.intoBag(bag, bottles, room)
  await patchSleeper(ctx, { userId, householdId: household._id }, { bag: next })
  return next
}

const collect = mutation({
  args: { spot: v.number() },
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
    await patchHousehold(ctx, household, 'sleep', ({ sleep }) => ({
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

const loadCar = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(
      ctx,
      'sleep',
      'driving',
      'favourite',
    )
    const car = await carAt(ctx, household, Date.now())
    const { spot } = user
    if (
      !hasArrived(household, 'driving') ||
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

const cashIn = mutation({
  args: {},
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

const pickUp = mutation({
  args: { number: v.number() },
  handler: async (ctx, { number }) => {
    const { user, household, name } = await requireHome(ctx, 'sleep')
    const partner = (await playersIn(ctx, household._id)).find(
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

const openPile = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'sleep')
    const { sleep } = household
    const pile = sleep?.players?.[user._id]?.pile ?? []
    if (pile.length === 0) return null
    const many = (kind: rules.FindKind) =>
      pile.filter((one) => one === kind).length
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
    if (many('rolls') > 0)
      await feed(ctx, user._id, many('rolls') * FILLS.rolls)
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

export const view = homeView(['sleep'], (home) => {
  const { sleep } = home
  return {
    players: sleep?.players ?? {},
    emptyUntil: sleep?.emptyUntil ?? {},
    trunk: sleep?.trunk ?? {},
    change: sleep?.change ?? 0,
    gnomes: sleep?.gnomes ?? 0,
  }
})

const meanwhile = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await getHousehold(
      ctx,
      householdId,
      'players',
      'residents',
      'sleep',
    )
    if (!userId || !home?.residents.includes(userId)) return []
    const since = home.players?.[userId]?.asleepSince
    const last = home.sleep?.players?.[userId]?.slept
    const from = since ?? last?.from
    if (from === undefined) return []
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
        (line) =>
          line.userId &&
          (line.userId !== userId || line.kind === 'sleepwalk') &&
          !QUIET.includes(line.kind ?? ''),
      )
      .slice(0, MAX_LINES)
      .reverse()
      .map(({ _id, text, kind, money }) => ({ _id, text, kind, money }))
  },
})
const MAX_LINES = 8
const QUIET = ['sleep', 'pile', 'find']

export const sleepApi = {
  goToBed,
  wake,
  wakePartner,
  collect,
  loadCar,
  cashIn,
  pickUp,
  openPile,
  meanwhile,
}
