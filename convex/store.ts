import { ConvexError, v } from 'convex/values'
import { annoyPartner } from './anger'
import { requireHome, requireOpen } from './lib/access'
import { BIG_SPENDING_FROM } from './lib/anger'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { bought, isFood } from './lib/kitchen'
import { residentsOf } from './lib/residents'
import {
  MAX_BASKET,
  receiptLines,
  receiptText,
  totalOf,
  wareOf,
  withoutLastOf,
} from './lib/store'
import { homeQuery, homeView } from './lib/homeView'

export const view = homeView({
  returns: v.object({ basket: v.array(v.string()) }),
  of: (home) => {
    return { basket: home.store?.basket ?? [] }
  },
})
export const current = homeQuery(view)

export const enter = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    requireOpen('market')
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
    requireOpen('market')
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
      store: { basket: withoutLastOf(household.store?.basket ?? [], itemId) },
    })
    return null
  },
})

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
    await logEvent(
      ctx,
      household._id,
      `${name} went to the supermarket: ${receiptText(basket, household.species)}.`,
      { kind: 'shopping', by: user._id, money: -total },
    )
    const residents = await residentsOf(ctx, household._id)
    const together = residents.some(
      ({ _id, online, spot }) =>
        _id !== user._id && online && spot?.place === 'store',
    )
    const dear = receiptLines(basket).find(
      ({ ware }) => ware.price >= BIG_SPENDING_FROM,
    )
    if (dear && !together)
      await annoyPartner(ctx, user._id, { kind: 'spent', itemId: dear.ware.id })
    return null
  },
})
