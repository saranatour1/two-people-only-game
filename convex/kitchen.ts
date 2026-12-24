import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { easeAngerOfBoth } from './anger'
import { hasEaten, partnerBeside } from './doner'
import { rememberDeed } from './favourite'
import { requireHome } from './lib/access'
import { bowlIn } from './lib/bowl'
import { FULL_LEVEL, needLevel } from './lib/catalog'
import { learn } from './lib/cookbook'
import * as cooking from './lib/cooking'
import { MEAL_EASES_ANGER, msUntilHungry, isTogether } from './lib/doner'
import { verdictValidator } from './lib/fishing'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { mutation } from './lib/functions'
import * as rules from './lib/kitchen'
import { requirePet } from './lib/pet'
import { addArmfulToPan, nextStepTip } from './lib/recipes'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'
import { leftWhenEaten, leftOfDish } from './lib/trash'
import { jobDone } from './settle'
import { refresh } from './sleep'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

async function requireInFlat(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  if (caller.user.spot?.place !== 'flat')
    throw new ConvexError('You are not in the flat.')
  return caller
}

/** Moves one pet food from the door into the kitchen, or back into a hand. */
export const putAway = mutation({
  args: { itemId: v.string(), back: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { itemId, back = false }) => {
    const { household } = await requireInFlat(ctx)
    const { inventory, kitchen = {} } = household
    const from = back ? kitchen.away : inventory
    if (!Object.hasOwn(rules.PET_FOOD, itemId) || !from?.[itemId])
      throw new ConvexError('That is gone already.')
    const after = rules.petFoodMoved(
      { inventory, away: kitchen.away },
      itemId,
      back ? -1 : 1,
    )
    await patchHousehold(ctx, household, {
      inventory: after.inventory,
      kitchen: { ...kitchen, away: after.away },
    })
    return null
  },
})

/** Everything from the shopping bag, all at once. */
export const unpack = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireInFlat(ctx)
    const { kitchen = {} } = household
    if (Object.values(kitchen.bag ?? {}).some((count) => count > 0))
      await addTrash(ctx, household._id, 'receipt')
    // Not out of the hands of the other one.
    const held = (await residentsOf(ctx, household._id)).flatMap(
      ({ _id, spot }) => (_id !== user._id && spot?.carrying) || [],
    )
    let after = {
      inventory: household.inventory,
      away: kitchen.away ?? {},
    }
    for (const id of Object.keys(rules.PET_FOOD)) {
      const count =
        (household.inventory[id] ?? 0) - held.filter((one) => one === id).length
      if (count > 0) after = rules.petFoodMoved(after, id, count)
    }
    await patchHousehold(ctx, household, {
      inventory: after.inventory,
      kitchen: { ...rules.unpacked(kitchen), away: after.away },
    })
    return null
  },
})

/** Nobody can hold more than this, whatever their browser says. */
const MAX_TAKEN_AT_ONCE = 10

/** Puts what you hold on the table, as far as there is room for it. */
export const put = mutation({
  args: { thing: v.string(), more: v.optional(v.array(v.string())) },
  returns: rules.leftValidator,
  handler: async (ctx, { thing, more = [] }) => {
    const { user, household, name } = await requireInFlat(ctx)
    const things = [thing, ...more.slice(0, MAX_TAKEN_AT_ONCE)]
    if (!things.every(rules.isThing)) throw new ConvexError('Not on the table.')
    const before = household.kitchen ?? {}
    const { kitchen: after, left, why } = rules.putArmfulOnTable(before, things)
    if (why && left.length === things.length) throw new ConvexError(why)
    await patchHousehold(ctx, household, { kitchen: after })
    if (rules.isSet(after.table) && !rules.isSet(before.table))
      await logEvent(
        ctx,
        household._id,
        `${name} set the table. For two, with glasses.`,
        { kind: 'table', by: user._id },
      )
    return { left, why }
  },
})

/** Takes it off the table again. */
export const clear = mutation({
  args: { thing: v.string() },
  returns: v.null(),
  handler: async (ctx, { thing }) => {
    const { household } = await requireInFlat(ctx)
    const after =
      rules.isThing(thing) && rules.takeOffTable(household.kitchen ?? {}, thing)
    if (!after) throw new ConvexError('That is gone already.')
    await patchHousehold(ctx, household, { kitchen: after })
    return null
  },
})

/** One change to the kitchen by somebody who stands in it. */
async function changeKitchen(
  ctx: MutationCtx,
  what: (kitchen: rules.Kitchen, now: number) => Partial<rules.Kitchen>,
) {
  const caller = await requireInFlat(ctx)
  const kitchen = caller.household.kitchen ?? {}
  const after = { ...kitchen, ...what(kitchen, Date.now()) }
  await patchHousehold(ctx, caller.household, { kitchen: after })
  return { ...caller, kitchen: after }
}

/** Puts what you hold in the pan, as far as it belongs together. */
export const addToPan = mutation({
  args: { food: v.string(), more: v.optional(v.array(v.string())) },
  returns: rules.leftValidator,
  handler: async (ctx, { food, more = [] }) => {
    const foods = [food, ...more.slice(0, MAX_TAKEN_AT_ONCE)]
    if (!foods.every(rules.isFood)) throw new ConvexError('Not in the pan.')
    let result: ReturnType<typeof addArmfulToPan> | undefined
    await changeKitchen(ctx, (kitchen, now) => {
      const pan = kitchen.pan ?? { in: [] }
      const stage = cooking.stageOf(pan, now)
      if (kitchen.meal) throw new ConvexError('There is still food in it.')
      if (kitchen.greasy) throw new ConvexError(rules.DIRTY_PAN_TEXT)
      if (stage !== 'cold') throw new ConvexError('It is cooking already.')
      result = addArmfulToPan(kitchen, pan.in, foods)
      const { added, why } = result
      if (why && added.length === 0) throw new ConvexError(why)
      return {
        ...result.kitchen,
        pan: { ...pan, in: [...pan.in, ...added] },
      }
    })
    const { left = [], why = null } = result ?? {}
    return { left, why }
  },
})

/** Changed your mind before the stove was on. */
export const emptyPan = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await changeKitchen(ctx, (kitchen, now) => {
      if (cooking.stageOf(kitchen.pan, now) !== 'cold')
        throw new ConvexError('It is hot.')
      const back = (kitchen.pan?.in ?? []).filter(rules.isFood)
      return {
        ...back.reduce(
          (after, food) => rules.withStock(after, food, 1),
          kitchen,
        ),
        pan: undefined,
      }
    })
    return null
  },
})

export const turnOn = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    // Until now all of it could still go back.
    let used: ReadonlyArray<string> = []
    const { household, kitchen } = await changeKitchen(ctx, (kitchen, now) => {
      const { pan } = kitchen
      if (!pan?.in.length) throw new ConvexError('The pan is empty.')
      if (pan.hotAt) return {}
      if (!cooking.isRecipe(pan.in))
        throw new ConvexError(nextStepTip(kitchen, pan.in))
      used = pan.in
      return { pan: { ...pan, hotAt: now } }
    })
    await addTrash(ctx, household._id, ...leftWhenEaten(kitchen, used))
    return null
  },
})

export const stir = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await changeKitchen(ctx, ({ pan }, now) =>
      pan && cooking.canStir(pan, now)
        ? { pan: { ...pan, stirs: (pan.stirs ?? 0) + 1, stirredAt: now } }
        : {},
    )
    return null
  },
})

/** Off the heat, and into somebody's hands. */
export const takeOff = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name, kitchen } = await changeKitchen(
      ctx,
      ({ pan, meal }, now) => {
        if (meal || !pan?.hotAt) throw new ConvexError('That is gone already.')
        return { pan: undefined, meal: cooking.mealFromPan(pan, now) }
      },
    )
    // Nobody gets out of making dinner with something for the pet.
    if (kitchen.meal && !cooking.isForPet(kitchen.meal.dish))
      await jobDone(ctx, household._id, user._id, 'cook')
    if (kitchen.meal?.how === 'perfect')
      await learn(
        ctx,
        { householdId: household._id, userId: user._id },
        kitchen.meal.dish,
      )
    if (kitchen.meal?.how === 'burnt')
      await logEvent(
        ctx,
        household._id,
        `${name} burnt the ${cooking.cookedName(kitchen.meal.dish)}. The smoke alarm agreed.`,
        { kind: 'cooking', by: user._id },
      )
    return null
  },
})

/** On the table, or off it again. */
export const serve = mutation({
  args: { served: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { served }) => {
    await changeKitchen(ctx, ({ meal }) => {
      if (!meal) throw new ConvexError('That is gone already.')
      return { meal: { ...meal, served } }
    })
    return null
  },
})

/** Nobody wants the rest. */
export const scrape = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    let scraped: string | undefined
    const { household } = await changeKitchen(ctx, ({ meal, greasy }) => {
      scraped = meal?.dish
      return { meal: undefined, greasy: greasy || meal !== undefined }
    })
    if (scraped) await addTrash(ctx, household._id, leftOfDish(scraped))
    return null
  },
})

/** Something cooked for the pet, out of the pan into its bowl. */
export const serveToPet = mutation({
  args: {},
  returns: verdictValidator,
  handler: async (ctx) => {
    const { user, household, name } = await requireInFlat(ctx)
    requirePet(household)
    const { _id, petName, needs, kitchen = {} } = household
    const { meal } = kitchen
    if (!meal) throw new ConvexError('That is gone already.')
    if (!cooking.isForPet(meal.dish))
      throw new ConvexError(`${cooking.cookedName(meal.dish)} is for people.`)
    const now = Date.now()
    const level = needLevel('food', needs.food, now)
    if (level >= FULL_LEVEL)
      throw new ConvexError(`${petName} is full. Keep it warm.`)

    const verdict = cooking.petVerdictOnMeal(_id, meal)
    const food =
      verdict === 'refused'
        ? needs.food
        : {
            level: Math.min(100, level + cooking.PAN_FILLS_PET[verdict]),
            at: now,
          }
    await patchHousehold(ctx, household, {
      kitchen: { ...kitchen, meal: undefined, greasy: true },
      needs: { ...needs, food },
      lastReaction: { kind: verdict, itemId: 'cooked', at: now },
    })
    await rememberDeed(ctx, _id, user._id, verdict)
    if (verdict === 'refused') await addTrash(ctx, _id, leftOfDish(meal.dish))
    else {
      await scheduleNeedAlarm(ctx, _id, 'food', food)
      await jobDone(ctx, _id, user._id, 'feed')
    }
    const dish = cooking.cookedName(meal.dish)
    await logEvent(
      ctx,
      _id,
      {
        loved: `${name} cooked ${dish} for ${petName}, who licked the bowl across the kitchen floor.`,
        ate: `${name} cooked ${dish} for ${petName}. It was eaten, and not mentioned again.`,
        refused: `${name} cooked ${dish} for ${petName}. ${petName} tried to bury it.`,
      }[verdict],
      { kind: 'meal', by: user._id },
    )
    return verdict
  },
})

/** One of the two portions, at one of the two places. */
export const eat = mutation({
  args: { place: v.union(v.literal(0), v.literal(1)) },
  returns: v.null(),
  handler: async (ctx, { place }) => {
    const { user, household, name } = await requireInFlat(ctx)
    const { kitchen = {}, doner } = household
    const { meal, table = [], dirty = false } = kitchen
    const eaten = meal?.eaten ?? []
    if (!meal?.served) throw new ConvexError('There is nothing on the table.')
    if (eaten.includes(place)) throw new ConvexError('This plate is empty.')
    const now = Date.now()
    if (msUntilHungry(doner?.players?.[user._id]?.ate, now) > 0)
      throw new ConvexError('You are still full.')
    const partner = await partnerBeside(ctx, household, user)
    const together =
      partner !== null &&
      eaten.length > 0 &&
      isTogether(doner?.players?.[partner._id]?.ate, now)

    // The first one to finish has made the plates dirty, and that is fine.
    const set = rules.isSet(table) && (!dirty || eaten.length > 0)
    const candle = set && table.includes('candle')
    const { health, energy } = cooking.MEAL_DOES[meal.how]
    const good = meal.how === 'good' || meal.how === 'perfect'
    const extra = set && good ? cooking.SET_TABLE_BONUS : 0
    if (health > 0) await heal(ctx, user._id, health + extra)
    await refresh(
      ctx,
      { userId: user._id, householdId: household._id },
      energy + extra,
    )
    await hasEaten(ctx, household._id, user._id)
    const text =
      together &&
      cooking.dinnerReview([partner.name ?? 'Someone', name], meal, {
        set,
        candle,
      })
    if (together)
      await easeAngerOfBoth(ctx, household._id, candle ? 20 : MEAL_EASES_ANGER)
    await patchHousehold(ctx, household, {
      kitchen: {
        ...rules.eatenFrom(kitchen, place),
        ...(text && { said: { text, at: now } }),
      },
    })
    // It has burnt down by the time the last plate is empty.
    if (table.includes('candle') && eaten.length + 1 >= cooking.PORTIONS)
      await addTrash(ctx, household._id, 'candle')
    if (text)
      await logEvent(ctx, household._id, text, { kind: 'dinner', by: user._id })
    if (text) {
      const who = { householdId: household._id, userId: user._id }
      // One line for both of them, if there are two at once.
      const said = candle ? await learn(ctx, who, 'candle', text) : text
      if (household.family?.married) await learn(ctx, who, 'married', said)
    }
    return null
  },
})

/** Everything that is dirty, at the sink. Grandma's bowl too. */
export const wash = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireInFlat(ctx)
    const { kitchen = {} } = household
    await patchHousehold(ctx, household, {
      kitchen: {
        ...kitchen,
        dirty: false,
        greasy: false,
        ...(bowlIn(household, Date.now()) === 'dirty' && {
          bowl: { clean: true },
        }),
      },
    })
    if (rules.needsWashing(kitchen))
      await jobDone(ctx, household._id, user._id, 'dishes')
    return null
  },
})

/** The kitchen as both players see it. Never reads `users`. */
export const view = homeView({
  returns: rules.home,
  of: (home) => {
    return home.kitchen ?? {}
  },
})
export const current = homeQuery(view)
