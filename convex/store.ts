import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { annoyPartner } from './anger'
import { requireHome } from './lib/access'
import { BIG_SPENDING } from './lib/anger'
import { logEvent, patchHousehold } from './lib/house'
import { bought, isFood } from './lib/kitchen'
import { residentsOf } from './lib/residents'
import {
  MAX_BASKET,
  linesOf,
  totalOf,
  wareName,
  wareOf,
  without,
} from './lib/store'

/** What is in the basket that you both fill. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), v.object({ basket: v.array(v.string()) })),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return { basket: home.store?.basket ?? [] }
  },
})

/** Walks in. A basket nobody stayed with has been put away in the meantime. */
export const enter = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    if (!household.store?.basket?.length) return null
    const others = await residentsOf(ctx, household._id)
    const kept = others.some(
      ({ _id, online, spot }) =>
        _id !== user._id && online && spot?.place === 'store',
    )
    if (!kept) await patchHousehold(ctx, household, { store: {} })
    return null
  },
})

export const take = mutation({
  args: { itemId: v.string() },
  returns: v.null(),
  handler: async (ctx, { itemId }) => {
    const { household } = await requireHome(ctx)
    if (!wareOf(itemId)) throw new ConvexError('The shop does not sell that.')
    const basket = household.store?.basket ?? []
    if (basket.length >= MAX_BASKET)
      throw new ConvexError('The basket is full. Pay first.')
    await patchHousehold(ctx, household, {
      store: { basket: [...basket, itemId] },
    })
    return null
  },
})

export const putBack = mutation({
  args: { itemId: v.string() },
  returns: v.null(),
  handler: async (ctx, { itemId }) => {
    const { household } = await requireHome(ctx)
    await patchHousehold(ctx, household, {
      store: { basket: without(household.store?.basket ?? [], itemId) },
    })
    return null
  },
})

/**
 * Pays for everything at once. `total` is what the player saw: a partner may
 * have put something in since, and nobody pays for what they did not check.
 */
export const pay = mutation({
  args: { total: v.number() },
  returns: v.null(),
  handler: async (ctx, { total }) => {
    const { user, household, name } = await requireHome(ctx)
    const basket = household.store?.basket ?? []
    if (basket.length === 0) throw new ConvexError('The basket is empty.')
    if (totalOf(basket) !== total)
      throw new ConvexError('The basket has changed. Check it again.')
    if (household.wallet < total)
      throw new ConvexError(`You are €${total - household.wallet} short.`)
    const inventory = { ...household.inventory }
    for (const id of basket)
      if (!isFood(id)) inventory[id] = (inventory[id] ?? 0) + 1
    const food = basket.filter(isFood)
    await patchHousehold(ctx, household, {
      wallet: household.wallet - total,
      inventory,
      ...(food.length > 0 && {
        kitchen: bought(household.kitchen ?? {}, food),
      }),
      store: {},
    })
    const receipt = linesOf(basket).map(
      ({ ware, count }) =>
        `${count > 1 ? `${count} × ` : ''}${wareName(ware, household.species)}`,
    )
    await logEvent(
      ctx,
      household._id,
      `${name} went to the supermarket: ${receipt.join(', ')}.`,
      { kind: 'shopping', by: user._id, money: -total },
    )
    // Whoever stood next to it when it was paid has nothing to say.
    const residents = await residentsOf(ctx, household._id)
    const together = residents.some(
      ({ _id, online, spot }) =>
        _id !== user._id && online && spot?.place === 'store',
    )
    const dear = linesOf(basket).find(({ ware }) => ware.price >= BIG_SPENDING)
    if (dear && !together)
      await annoyPartner(ctx, user._id, { kind: 'spent', itemId: dear.ware.id })
    return null
  },
})
