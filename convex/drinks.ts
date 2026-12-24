import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireOpen } from './lib/access'
import * as rules from './lib/drinks'
import type { Hooks, Resident } from './lib/features'
import { mutation } from './lib/functions'
import { homeView } from './lib/homeView'
import { logEvent, patchHousehold } from './lib/house'
import { stockOf, withStock } from './lib/kitchen'
import { leftWhenEaten } from './lib/trash'
import { addTrash } from './trash'

const setDrinker = (
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  drinker: rules.Drinker,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ drinks }) => ({
    drinks: { players: { ...drinks?.players, [userId]: drinker } },
  }))

export const hooks: Hooks<'drinks'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const { [userId]: drinker, ...players } = household?.drinks?.players ?? {}
    if (!drinker) return undefined
    await patchHousehold(ctx, { _id: householdId }, { drinks: { players } })
    return drinker
  },
  movedIn: async (ctx, who, kept) => {
    if (kept) await setDrinker(ctx, who, kept)
  },
}

/** One at the counter of the pub, paid for and drunk there. */
export const order = mutation({
  args: { drink: v.union(...rules.DRINK_IDS.map((id) => v.literal(id))) },
  returns: v.null(),
  handler: async (ctx, { drink }) => {
    const { user, household, name } = await requireHome(ctx)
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
    if (household.wallet < price)
      throw new ConvexError(`You are €${price - household.wallet} short.`)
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

/** A bottle from the fridge at home, which is in somebody's hands. */
export const drink = mutation({
  args: { drink: v.string() },
  returns: v.null(),
  handler: async (ctx, { drink: id }) => {
    const { user, household } = await requireHome(ctx)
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
    await setDrinker(
      ctx,
      { userId: user._id, householdId: household._id },
      after,
    )
    await addTrash(
      ctx,
      household._id,
      ...leftWhenEaten(left, [id]),
      // Nobody holds on to a glass in that state.
      ...(rules.hadEnough(after, now) ? (['tumbler'] as const) : []),
    )
    return null
  },
})

/** What both players have had. Never reads `users`. */
export const view = homeView({
  returns: rules.home,
  of: (home) => home.drinks ?? {},
})
