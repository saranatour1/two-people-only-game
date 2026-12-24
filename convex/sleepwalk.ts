import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { raised, withLearned } from './house'
import { requireHousehold } from './lib/access'
import { MEALS, findItem, itemName } from './lib/catalog'
import { doingOf } from './lib/doing'
import type { Resident } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { needsWashing } from './lib/kitchen'
import { petPlace, washOf } from './lib/pet'
import { dutyText } from './lib/settle'
import * as rules from './lib/sleepwalk'
import { withTasteForNewFoods } from './lib/tastes'
import { LEFT_OF_PET_FOOD } from './lib/trash'
import { jobDone } from './settle'
import { patchSleeper } from './sleep'
import { worldTotals } from './stats'
import { addTrash, awaitInspection } from './trash'

type Home = Doc<'households'>

export const buy = mutation({
  args: { habit: rules.habitValidator },
  returns: v.null(),
  handler: async (ctx, { habit }) => {
    const { user, household, name } = await requireHousehold(ctx)
    const { habits } = household.sleep?.players?.[user._id] ?? {}
    if (habits?.[habit] !== undefined)
      throw new ConvexError('You do that in your sleep already.')
    const { price } = rules.findHabit(habit)
    if (household.wallet < price)
      throw new ConvexError(`You are €${price - household.wallet} short.`)
    await patchHousehold(ctx, household, { wallet: household.wallet - price })
    await patchSleeper(
      ctx,
      { userId: user._id, householdId: household._id },
      { habits: { ...habits, [habit]: true } },
    )
    await logEvent(
      ctx,
      household._id,
      `${name} learned to ${dutyText(habit, household.petName)} while asleep.`,
      { kind: 'habit', by: user._id, money: -price },
    )
    return null
  },
})

/** Switches a habit on or off that somebody has bought. */
export const turn = mutation({
  args: { habit: rules.habitValidator, on: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { habit, on }) => {
    const { user, household } = await requireHousehold(ctx)
    const { habits } = household.sleep?.players?.[user._id] ?? {}
    if (habits?.[habit] === undefined)
      throw new ConvexError('You have to buy that first.')
    await patchSleeper(
      ctx,
      { userId: user._id, householdId: household._id },
      { habits: { ...habits, [habit]: on } },
    )
    return null
  },
})

/** Time stands still in a flat where nobody is playing. */
const timeIn = ({ clock }: Home) => clock?.pausedAt ?? Date.now()

const flatOf = (home: Home) => ({
  hasPet:
    ['flat', 'lap'].includes(petPlace(home).at) && !washOf(home, Date.now()),
  food: home.needs.food,
  away: home.kitchen?.away,
  dirty: needsWashing(home.kitchen),
  trash: home.trash,
})

/** The flat and the one who sleeps there, if they still do. */
async function asleepIn(ctx: MutationCtx, { userId, householdId }: Resident) {
  const [household, user] = await Promise.all([
    ctx.db.get('households', householdId),
    ctx.db.get('users', userId),
  ])
  if (!household || user?.householdId !== householdId) return null
  if (doingOf(user, household, Date.now()).state !== 'asleep') return null
  return { household, user }
}

/** A moment after falling asleep: gets up, if there is anything to do. */
export const begin = internalMutation({
  args: {
    userId: v.id('users'),
    householdId: v.id('households'),
    /** When they fell asleep. A later sleep has a walk of its own. */
    since: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { userId, householdId, since }) => {
    const { household } = (await asleepIn(ctx, { userId, householdId })) ?? {}
    if (household?.players?.[userId]?.asleepSince !== since) return null
    const sleepers = household.sleep?.players ?? {}
    const now = Date.now()
    const taken = Object.entries(sleepers).flatMap(([id, { night }]) =>
      id !== userId && night && rules.isWalking(night, now) ? night.jobs : [],
    )
    const jobs = rules.jobsFor(
      sleepers[userId]?.habits,
      flatOf(household),
      timeIn(household),
      taken,
    )
    if (jobs.length === 0) return null
    const night = { at: now, jobs }
    await patchSleeper(ctx, { userId, householdId }, { night })
    await ctx.scheduler.runAt(
      rules.nightEnds(night),
      internal.sleepwalk.finish,
      { userId, householdId, at: now },
    )
    return null
  },
})

/** Back in bed. Whoever was woken on the way has done nothing. */
export const finish = internalMutation({
  args: {
    userId: v.id('users'),
    householdId: v.id('households'),
    at: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { userId, householdId, at }) => {
    const who = { userId, householdId }
    const { household, user } = (await asleepIn(ctx, who)) ?? {}
    const night = household?.sleep?.players?.[userId]?.night
    if (!user || night?.at !== at) return null
    await patchSleeper(ctx, who, { night: undefined })
    for (const job of night.jobs) {
      // Read again: the job before may have changed it, or somebody was faster.
      const home = (await ctx.db.get('households', householdId))!
      if (!rules.isDue(job, flatOf(home), timeIn(home))) continue
      const text = await JOBS[job](ctx, home, user.name ?? 'Someone')
      await jobDone(ctx, householdId, userId, job, 'asleep')
      await logEvent(ctx, householdId, text, { kind: 'sleepwalk', by: userId })
    }
    return null
  },
})

/** Each does its job, and says how it went. */
const JOBS: Record<
  rules.HabitId,
  (ctx: MutationCtx, home: Home, name: string) => Promise<string>
> = {
  /** Never tells `remember`: the pet knows who was asleep. */
  feed: async (ctx, home, name) => {
    const { petName, species, learned, kitchen, needs } = home
    const tastes = withTasteForNewFoods(home.tastes, Math.random)
    const away = kitchen?.away ?? {}
    const eats = [tastes.lovedFood, ...tastes.okayFoods]
    const itemId = rules.grabbed(
      away,
      eats.filter((id) => learned.includes(id)),
      Math.random,
    )!
    const item = findItem(itemId)!
    const food = itemName(item, species)
    const now = timeIn(home)
    const used = {
      tastes,
      kitchen: { ...kitchen, away: { ...away, [itemId]: away[itemId] - 1 } },
      learned: withLearned(learned, itemId),
    }
    const packaging = LEFT_OF_PET_FOOD[itemId]
    if (packaging) await addTrash(ctx, home._id, packaging)
    if (!eats.includes(itemId)) {
      await patchHousehold(ctx, home, {
        ...used,
        wasted: home.wasted + item.price,
        lastReaction: { kind: 'refused', itemId, at: Date.now() },
      })
      await worldTotals.inc(ctx, 'mealsRefused')
      return `${name} served ${food} while asleep. ${petName} let it stand there. €${item.price} wasted.`
    }
    const kind = tastes.lovedFood === itemId ? 'loved' : 'ate'
    const level = raised('food', needs.food, MEALS[kind], now)
    await patchHousehold(ctx, home, {
      ...used,
      needs: { ...needs, food: level },
      lastReaction: { kind, itemId, at: Date.now() },
    })
    await scheduleNeedAlarm(ctx, home._id, 'food', level)
    return `${name} fed ${petName} ${food} while asleep. ${petName} ate it and thanked nobody.`
  },
  dishes: async (ctx, home, name) => {
    await patchHousehold(ctx, home, {
      kitchen: { ...home.kitchen, dirty: false, greasy: false },
    })
    if (Math.random() >= rules.SLIP_CHANCE)
      return `${name} washed up while asleep.`
    await addTrash(ctx, home._id, 'mug')
    return `${name} washed up while asleep. One mug did not survive.`
  },
  trash: async (ctx, home, name) => {
    const before = home.trash ?? {}
    const { trash, slipped } = rules.takenDown(before, Date.now(), Math.random)
    await patchHousehold(ctx, home, { trash })
    await awaitInspection(ctx, home._id, before, trash)
    return slipped
      ? `${name} took the trash out while asleep. One thing went in the wrong bin.`
      : `${name} took the trash out while asleep.`
  },
}
