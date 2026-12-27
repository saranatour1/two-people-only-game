import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { requireHome, requireOpen } from '../lib/access'
import * as rules from '../lib/drinks'
import type { Hooks, Resident } from '../lib/features'
import { mutation } from '../lib/functions'
import { homeView } from '../lib/homeView'
import { logEvent } from '../lib/house'
import { stockOf, withStock } from '../lib/kitchen'
import { withOwnEmpty } from '../lib/sleep'
import { leftWhenEaten } from '../lib/trash'
import { patchSleeper } from './sleep'
import { addTrash } from './trash'
import { getHousehold, patchHousehold } from '../lib/household'
import { requireMoney } from '../lib/money'

const setDrinker = (
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  drinker: rules.Drinker,
) =>
  patchHousehold(ctx, { _id: householdId }, 'drinks', ({ drinks }) => ({
    drinks: { players: { ...drinks?.players, [userId]: drinker } },
  }))

export const hooks: Hooks<'drinks'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await getHousehold(ctx, householdId, 'drinks')
    const { [userId]: drinker, ...players } = household?.drinks?.players ?? {}
    if (!drinker) return undefined
    await patchHousehold(ctx, { _id: householdId }, { drinks: { players } })
    return drinker
  },
  movedIn: async (ctx, who, kept) => {
    if (kept) await setDrinker(ctx, who, kept)
  },
}

const order = mutation({
  args: { drink: v.union(...rules.DRINK_IDS.map((id) => v.literal(id))) },
  handler: async (ctx, { drink }) => {
    const { user, household, name } = await requireHome(ctx, 'drinks')
    const { spot } = user
    const { x, z, name: pub, enough } = rules.PUB
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - x, spot.z - z) > rules.REACH
    )
      throw new ConvexError('You are too far from the counter.')
    requireOpen('pub')
    const now = Date.now()
    const drinker = household.drinks?.players?.[user._id]
    if (rules.hadEnough(drinker, now)) throw new ConvexError(enough)
    const { price } = rules.MENU[drink]
    requireMoney(household, price)
    await patchHousehold(ctx, household, { wallet: household.wallet - price })
    await setDrinker(
      ctx,
      { userId: user._id, householdId: household._id },
      rules.afterDrink(drinker, drink, now),
    )
    await logEvent(
      ctx,
      household._id,
      `${name} had a ${rules.DRINKS[drink].name.toLowerCase()} at ${pub}.`,
      { kind: 'drinks', by: user._id, money: -price },
    )
    return null
  },
})

const drink = mutation({
  args: { drink: v.string() },
  handler: async (ctx, { drink: id }) => {
    const { user, household } = await requireHome(
      ctx,
      'drinks',
      'kitchen',
      'sleep',
    )
    if (!rules.isBottled(id)) throw new ConvexError('You cannot drink that.')
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not in the flat.')
    const now = Date.now()
    const drinker = household.drinks?.players?.[user._id]
    if (rules.hadEnough(drinker, now))
      throw new ConvexError('You have had enough. Wait a few minutes.')
    const kitchen = household.kitchen ?? {}
    if (stockOf(kitchen, id) < 1) throw new ConvexError('That is all gone.')
    const left = withStock(kitchen, id, -1)
    await patchHousehold(ctx, household, { kitchen: left })
    const after = rules.afterDrink(drinker, id, now)
    const who = { userId: user._id, householdId: household._id }
    await setDrinker(ctx, who, after)
    const empty = rules.EMPTY_OF[id]
    if (empty) {
      const { bag } = household.sleep?.players?.[user._id] ?? {}
      await patchSleeper(ctx, who, { bag: withOwnEmpty(bag, empty) })
    }
    await addTrash(
      ctx,
      household._id,
      ...leftWhenEaten(left, [id]),
      ...(rules.hadEnough(after, now) ? (['tumbler'] as const) : []),
    )
    return null
  },
})

export const view = homeView((home) => home.drinks ?? {})

export const drinksApi = { order, drink }
