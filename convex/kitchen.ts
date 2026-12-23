import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/kitchen'
import { residentsOf } from './lib/residents'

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
    const after = rules.moved(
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
      if (count > 0) after = rules.moved(after, id, count)
    }
    await patchHousehold(ctx, household, {
      inventory: after.inventory,
      kitchen: { ...kitchen, away: after.away },
    })
    return null
  },
})

/** Puts what you hold on the table. */
export const put = mutation({
  args: { thing: v.string() },
  returns: v.null(),
  handler: async (ctx, { thing }) => {
    const { user, household, name } = await requireInFlat(ctx)
    if (!rules.isThing(thing)) throw new ConvexError('Not on the table.')
    const before = household.kitchen ?? {}
    const after = rules.put(before, thing)
    if (typeof after === 'string') throw new ConvexError(after)
    await patchHousehold(ctx, household, { kitchen: after })
    if (rules.isSet(after.table) && !rules.isSet(before.table))
      await logEvent(
        ctx,
        household._id,
        `${name} set the table. For two, with glasses.`,
        { kind: 'table', by: user._id },
      )
    return null
  },
})

/** Takes it off the table again. */
export const clear = mutation({
  args: { thing: v.string() },
  returns: v.null(),
  handler: async (ctx, { thing }) => {
    const { household } = await requireInFlat(ctx)
    const after =
      rules.isThing(thing) && rules.clear(household.kitchen ?? {}, thing)
    if (!after) throw new ConvexError('That is gone already.')
    await patchHousehold(ctx, household, { kitchen: after })
    return null
  },
})

/** The kitchen as both players see it. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.home),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.kitchen ?? {}
  },
})
