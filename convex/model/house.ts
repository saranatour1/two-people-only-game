import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { annoyPartner, feelAboutPet } from './anger'
import { BIG_SPENDING_FROM } from '../lib/anger'
import { catchUpOnEvent } from './events'
import { rememberDeed } from './favourite'
import { requireHome, requireHousehold } from '../lib/access'
import { setAlarm } from '../lib/alarms'
import { doingOf, isGone } from '../lib/doing'
import { wages } from '../lib/family'
import type { NeedName, ShiftId } from '../lib/catalog'
import {
  DELIVERY_MS,
  FULL_LEVEL,
  MAX_BOXES,
  MAX_PENDING_DELIVERIES,
  MEALS,
  SHIFTS,
  boxesOf,
  findItem,
  itemName,
  leftToPickUp,
  needLevel,
  addToSupplies,
} from '../lib/catalog'
import { internalMutation, mutation } from '../lib/functions'
import { jobClosed, timeAt } from '../lib/hours'
import { logEvent, scheduleNeedAlarm } from '../lib/house'
import { GRANDMA_RESCUES_AFTER_MS } from '../lib/people'
import { requirePet } from '../lib/pet'
import { annoyedBy } from '../lib/petAnger'
import { carry, withSpot } from '../lib/coordinates'
import { MAX_BASKET, receiptLines, receiptText, totalOf } from '../lib/store'
import { withTasteForNewFoods } from '../lib/tastes'
import { LEFT_OF_PET_FOOD, withUsedBox, withoutFreeBox } from '../lib/trash'
import { playerOf, playersIn, storeShift } from '../lib/users'
import { missed } from './post'
import { jobDone } from './settle'
import { waste, worldTotals } from './stats'
import { addPayslip } from './tax'
import { addTrash } from './trash'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'
import { requireMoney } from '../lib/money'

export function raised(
  name: NeedName,
  need: { level: number; at: number },
  by: number,
  now: number,
) {
  return { level: Math.min(100, needLevel(name, need, now) + by), at: now }
}

async function putBoxDown(ctx: MutationCtx, household: Household<'floorBox'>) {
  await patchHousehold(ctx, household, { floorBox: { since: Date.now() } })
  if (household.floorBox) await addTrash(ctx, household._id, 'cardboard')
}

export function withLearned(learned: Array<string>, itemId: string) {
  return learned.includes(itemId) ? learned : [...learned, itemId]
}

const order = mutation({
  args: {
    itemIds: v.optional(v.array(v.string())),
    itemId: v.optional(v.string()),
  },
  handler: async (ctx, { itemId, itemIds = itemId ? [itemId] : [] }) => {
    const { user, household, name } = await requireHome(ctx, 'deliveries')
    if (itemIds.length === 0) throw new ConvexError('The box is empty.')
    if (itemIds.length > MAX_BASKET)
      throw new ConvexError(`Only ${MAX_BASKET} things fit in a box.`)
    if (!itemIds.every((id) => findItem(id)))
      throw new ConvexError('The shop does not sell that.')
    const total = totalOf(itemIds)
    requireMoney(household, total)
    if (boxesOf(household.deliveries).length >= MAX_PENDING_DELIVERIES) {
      throw new ConvexError(
        'The courier is already carrying enough. Wait for a delivery.',
      )
    }
    const box = {
      id: crypto.randomUUID(),
      arrivesAt: Date.now() + DELIVERY_MS,
    }
    await patchHousehold(ctx, household, {
      wallet: household.wallet - total,
      deliveries: [
        ...household.deliveries,
        ...itemIds.map((id) => ({ ...box, itemId: id })),
      ],
    })
    await ctx.scheduler.runAt(box.arrivesAt, internal.model.house.deliver, {
      householdId: household._id,
      deliveryId: box.id,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} ordered: ${receiptText(itemIds, household.species)}.`,
      { kind: 'order', by: user._id, money: -total },
    )
    const dear = receiptLines(itemIds).find(
      ({ ware }) => ware.price >= BIG_SPENDING_FROM,
    )
    if (dear)
      await annoyPartner(ctx, user._id, { kind: 'spent', itemId: dear.ware.id })
    return null
  },
})

export const deliver = internalMutation({
  args: { householdId: v.id('households'), deliveryId: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, deliveryId }) => {
    const household = await getHousehold(
      ctx,
      householdId,
      'players',
      'favourite',
      'post',
      'deliveries',
      'inventory',
      'needs',
    )
    if (!household) return null
    const itemIds = household.deliveries
      .filter(({ id }) => id === deliveryId)
      .map(({ itemId }) => itemId)
    if (itemIds.length === 0) return null
    if (await missed(ctx, household, deliveryId, itemIds)) return null
    await patchHousehold(ctx, household, {
      deliveries: household.deliveries.filter(
        (parcel) => parcel.id !== deliveryId,
      ),
      inventory: addToSupplies(household.inventory, itemIds),
    })
    await logEvent(
      ctx,
      householdId,
      `Delivered: ${receiptText(itemIds, household.species) || 'a mystery parcel'}.`,
      { kind: 'delivery' },
    )
    return null
  },
})

async function heldByPartner(
  ctx: MutationCtx,
  household: Household<'players'>,
  me: Doc<'users'>['_id'],
) {
  const partner = (await playersIn(ctx, household._id)).find(
    ({ _id }) => _id !== me,
  )
  if (!partner?.online || partner.shift) return null
  if (isGone(doingOf(partner, household, Date.now()).state)) return null
  return (await withSpot(ctx, partner)).spot?.carrying ?? null
}

const pickUp = mutation({
  args: { itemId: v.string() },
  handler: async (ctx, { itemId }) => {
    const { user, household } = await requireHome(ctx, 'inventory')
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not in the flat.')
    const held = await heldByPartner(ctx, household, user._id)
    if (leftToPickUp(household.inventory, itemId, [held]) < 1)
      throw new ConvexError('Your partner was faster.')
    await carry(ctx, user._id, itemId)
    return null
  },
})

const feed = mutation({
  args: { itemId: v.string() },
  handler: async (ctx, { itemId }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'bath',
      'petAt',
      'inventory',
      'tastes',
      'needs',
      'learned',
    )
    requirePet(household)
    const item = findItem(itemId)
    const stock = household.inventory[itemId] ?? 0
    if (!item || item.kind !== 'food' || stock < 1) {
      throw new ConvexError('There is none of that in the pantry.')
    }
    const now = Date.now()
    const { petName } = household
    const tastes = withTasteForNewFoods(household.tastes, Math.random)
    if (needLevel('food', household.needs.food, now) >= FULL_LEVEL) {
      throw new ConvexError(`${petName} is full. Save it for later.`)
    }
    const loved = tastes.lovedFood === itemId
    const okay = tastes.okayFoods.includes(itemId)
    const used = {
      tastes,
      inventory: { ...household.inventory, [itemId]: stock - 1 },
      learned: withLearned(household.learned, itemId),
    }
    const packaging = LEFT_OF_PET_FOOD[itemId]
    if (packaging) await addTrash(ctx, household._id, packaging)
    if (!loved && !okay) {
      await patchHousehold(ctx, household, {
        ...used,
        lastReaction: { kind: 'refused', itemId, at: now },
      })
      await waste(ctx, household, item.price)
      await worldTotals.inc(ctx, 'mealsRefused')
      await annoyPartner(ctx, user._id, { kind: 'food', itemId })
      await rememberDeed(ctx, household._id, user._id, 'refused')
      await logEvent(
        ctx,
        household._id,
        `${name} served ${itemName(item, household.species)}. ${petName} looked at it, then at ${name}, then left. €${item.price} wasted.`,
        { kind: 'meal', by: user._id },
      )
      return null
    }
    const food = raised(
      'food',
      household.needs.food,
      loved ? MEALS.loved : MEALS.ate,
      now,
    )
    await patchHousehold(ctx, household, {
      ...used,
      needs: { ...household.needs, food },
      lastReaction: { kind: loved ? 'loved' : 'ate', itemId, at: now },
    })
    await rememberDeed(ctx, household._id, user._id, loved ? 'loved' : 'ate')
    await scheduleNeedAlarm(ctx, household._id, 'food', food)
    await jobDone(ctx, household._id, user._id, 'feed')
    await logEvent(
      ctx,
      household._id,
      loved
        ? `${petName} inhaled the ${itemName(item, household.species)}. This is the one.`
        : `${petName} ate the ${itemName(item, household.species)} without breaking eye contact.`,
      { kind: 'meal', by: user._id },
    )
    return null
  },
})

const play = mutation({
  args: { itemId: v.string() },
  handler: async (ctx, { itemId }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'bath',
      'petAt',
      'inventory',
      'learned',
      'tastes',
      'needs',
      'floorBox',
    )
    requirePet(household)
    const item = findItem(itemId)
    const stock = household.inventory[itemId] ?? 0
    if (!item || item.kind !== 'toy' || stock < 1) {
      throw new ConvexError('You do not have that toy.')
    }
    const now = Date.now()
    const { petName } = household
    const learned = withLearned(household.learned, itemId)
    if (!household.learned.includes(itemId))
      await addTrash(ctx, household._id, 'wrap')
    if (household.tastes.lovedToy === itemId) {
      const fun = raised('fun', household.needs.fun, 45, now)
      await patchHousehold(ctx, household, {
        learned,
        needs: { ...household.needs, fun },
        lastReaction: {
          kind: 'played',
          itemId,
          atToys: household.learned.includes(itemId),
          at: now,
        },
      })
      await rememberDeed(ctx, household._id, user._id, 'played')
      await scheduleNeedAlarm(ctx, household._id, 'fun', fun)
      await logEvent(
        ctx,
        household._id,
        `${petName} actually played with the ${itemName(item, household.species)}. Tell everyone.`,
        { kind: 'toy', by: user._id },
      )
      return null
    }
    const fun = raised('fun', household.needs.fun, 30, now)
    await patchHousehold(ctx, household, {
      learned,
      inventory: { ...household.inventory, [itemId]: stock - 1 },
      needs: { ...household.needs, fun },
      lastReaction: { kind: 'box', itemId, at: now },
    })
    await putBoxDown(ctx, household)
    await waste(ctx, household, item.price)
    await worldTotals.inc(ctx, 'boxesChosen')
    await annoyPartner(ctx, user._id, { kind: 'toy', itemId })
    await feelAboutPet(ctx, household._id, user._id, (mood) =>
      annoyedBy(mood, { kind: 'box', at: now, itemId }),
    )
    await rememberDeed(ctx, household._id, user._id, 'box')
    await scheduleNeedAlarm(ctx, household._id, 'fun', fun)
    await logEvent(
      ctx,
      household._id,
      `${name} unboxed the ${itemName(item, household.species)}. ${petName} loves the box. €${item.price} wasted.`,
      { kind: 'toy', by: user._id },
    )
    return null
  },
})

const takeBoxFromTrash = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx, 'trash')
    if (household.boxes >= MAX_BOXES) {
      throw new ConvexError('That is enough cardboard for one home.')
    }
    const trash = withoutFreeBox(household.trash ?? {}, Date.now())
    if (!trash)
      throw new ConvexError(
        `Nobody has thrown out a box yet. Look again at ${timeAt(household.trash!.boxFrom!)}.`,
      )
    await patchHousehold(ctx, household, { boxes: household.boxes + 1, trash })
    await logEvent(
      ctx,
      household._id,
      `${name} rescued a cardboard box from the trash. Free.`,
      { kind: 'box', by: user._id },
    )
    return null
  },
})

const playWithBox = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(
      ctx,
      'bath',
      'petAt',
      'needs',
      'floorBox',
    )
    requirePet(household)
    if (household.boxes < 1) throw new ConvexError('No boxes left.')
    const now = Date.now()
    const fun = raised('fun', household.needs.fun, 30, now)
    await patchHousehold(ctx, household, {
      boxes: household.boxes - 1,
      needs: { ...household.needs, fun },
      lastReaction: { kind: 'box', itemId: 'box', at: now },
    })
    await putBoxDown(ctx, household)
    await rememberDeed(ctx, household._id, user._id, 'box')
    await scheduleNeedAlarm(ctx, household._id, 'fun', fun)
    await logEvent(
      ctx,
      household._id,
      household.species === 'cat'
        ? `${household.petName} moved into the free box. There are no plans to leave.`
        : `${household.petName} sat in the free box and looked very proud of it.`,
      { kind: 'box', by: user._id },
    )
    return null
  },
})

const pickUpBox = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireHome(ctx, 'floorBox', 'trash')
    if (!household.floorBox) throw new ConvexError('Your partner was faster.')
    const trash = withUsedBox(household.trash ?? {})
    if (!trash)
      throw new ConvexError(
        'There is no room by the bin. Take the trash out first.',
      )
    await patchHousehold(ctx, household, { floorBox: undefined, trash })
    return null
  },
})

export async function goToWork(ctx: MutationCtx, shiftId: ShiftId) {
  const { user, household, name } = await requireHome(
    ctx,
    'family',
    'residents',
  )
  const closed = jobClosed(shiftId, Date.now())
  if (closed) throw new ConvexError(`${closed}.`)
  const shift = SHIFTS.find((candidate) => candidate.id === shiftId)!
  const endsAt = Date.now() + shift.durationMs
  await storeShift(ctx, user._id, {
    name: shift.name,
    pay: wages(shift.pay, user._id, household),
    gross: shift.pay,
    endsAt,
  })
  await ctx.scheduler.runAt(endsAt, internal.model.house.finishShift, {
    userId: user._id,
    householdId: household._id,
    endsAt,
  })
  await logEvent(ctx, household._id, `${name} went to work: ${shift.name}.`, {
    kind: 'shift',
    by: user._id,
  })
}

const startShift = mutation({
  args: {
    shiftId: v.union(...SHIFTS.map(({ id }) => v.literal(id))),
  },
  handler: async (ctx, { shiftId }) => {
    await goToWork(ctx, shiftId)
    return null
  },
})

const quitShift = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHousehold(ctx)
    if (!user.shift) return null
    await storeShift(ctx, user._id, undefined)
    await catchUpOnEvent(ctx, household._id)
    await logEvent(ctx, household._id, `${name} left work early. Unpaid.`, {
      kind: 'shift',
      by: user._id,
    })
    return null
  },
})

export const finishShift = internalMutation({
  args: {
    userId: v.id('users'),
    householdId: v.id('households'),
    endsAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { userId, householdId, endsAt }) => {
    const user = await playerOf(ctx, userId)
    if (
      !user?.shift ||
      user.shift.endsAt !== endsAt ||
      user.householdId !== householdId
    )
      return null
    const household = await getHousehold(ctx, householdId)
    if (!household) return null
    const { pay, gross = pay, name: job } = user.shift
    await storeShift(ctx, userId, undefined)
    await patchHousehold(ctx, household, { wallet: household.wallet + pay })
    await logEvent(
      ctx,
      householdId,
      `${user.name ?? 'Someone'} finished work: ${job}.`,
      { kind: 'shift', by: userId, money: pay },
    )
    await addPayslip(ctx, { userId, householdId }, { gross, net: pay })
    return null
  },
})

export const needAlarm = internalMutation({
  args: {
    householdId: v.id('households'),
    name: v.union(v.literal('food'), v.literal('fun')),
    setAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { householdId, name, setAt }) => {
    const household = await getHousehold(ctx, householdId, 'needs', 'clock')
    if (!household || household.needs[name].at !== setAt) return null
    if (household.clock?.pausedAt !== undefined) return null
    await logEvent(
      ctx,
      householdId,
      name === 'food'
        ? `${household.petName} is hungry and is telling the whole street.`
        : `${household.petName} is bored. Something fell off a shelf.`,
      { kind: 'need' },
    )
    if (name === 'fun') return null
    const endsAt = Date.now() + GRANDMA_RESCUES_AFTER_MS
    const job = await ctx.scheduler.runAt(
      endsAt,
      internal.model.people.rescue,
      { householdId, setAt },
    )
    await setAlarm(ctx, householdId, 'food', { endsAt, job })
    return null
  },
})

export const houseApi = {
  order,
  pickUp,
  feed,
  play,
  takeBoxFromTrash,
  playWithBox,
  pickUpBox,
  startShift,
  quitShift,
}
