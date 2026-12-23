import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import * as rules from './lib/air'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'
import { payable } from './lib/trouble'

export const hooks: Hooks<'air'> = {}

/** Home, free, and in the same room as the window. */
async function requireInRoom(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  if (caller.user.spot?.place !== 'flat')
    throw new ConvexError('You have to be home for that.')
  return { ...caller, air: caller.household.air ?? {} }
}

/** Pushes the armchair out of the way of the window, or back in front of it. */
export const moveChair = mutation({
  args: { aside: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { aside }) => {
    const { user, household, air } = await requireInRoom(ctx)
    if (Boolean(air.aside) === aside) return null
    if (!aside && rules.windowOf(air) === 'open')
      throw new ConvexError('Close the window first.')
    await patchHousehold(ctx, household, {
      air: { ...air, aside, moved: { at: Date.now(), by: user._id } },
    })
    return null
  },
})

export const turnWindow = mutation({
  args: { to: rules.windowIs },
  returns: v.null(),
  handler: async (ctx, { to }) => {
    const { user, household, name, air: before } = await requireInRoom(ctx)
    if (rules.windowOf(before) === to) return null
    if (to === 'open' && !before.aside)
      throw new ConvexError('The armchair is in the way.')
    const now = Date.now()
    const { air, aired } = rules.windowTurned(before, to, now)
    const text = aired && rules.airedLine(name, aired)
    if (!text) {
      await patchHousehold(ctx, household, { air })
      return null
    }
    const money = payable(household.wallet, aired.bill)
    await patchHousehold(ctx, household, {
      wallet: household.wallet - money,
      air: {
        ...air,
        said: { text: money > 0 ? `${text} −€${money}` : text, at: now },
      },
    })
    await logEvent(ctx, household._id, text, {
      kind: 'air',
      by: user._id,
      ...(money > 0 && { money: -money }),
    })
    // Good air is for everybody who lives in it.
    if (aired.done)
      for (const { _id } of await residentsOf(ctx, household._id))
        await heal(ctx, _id, rules.AIRING_HEALS)
    return null
  },
})

export const turnHeating = mutation({
  args: { dial: v.number() },
  returns: v.null(),
  handler: async (ctx, { dial }) => {
    const { user, household, name, air } = await requireInRoom(ctx)
    if (!rules.isDial(dial)) throw new ConvexError('It does not go that far.')
    const was = rules.dialOf(air)
    if (was === dial) return null
    const now = Date.now()
    const next = {
      ...rules.heated(air, dial, now),
      turnedBy: user._id,
    }
    const { turnedBy } = air
    if (!turnedBy || turnedBy === user._id) {
      await patchHousehold(ctx, household, { air: next })
      return null
    }
    // Somebody had it the way they wanted it.
    const other = await ctx.db.get('users', turnedBy)
    const text = rules.heatingLine(
      { name, dial },
      other?.householdId === household._id
        ? { name: other.name ?? 'Someone', dial: was }
        : null,
    )
    await patchHousehold(ctx, household, {
      air: { ...next, said: { text, at: now, by: user._id } },
    })
    await logEvent(ctx, household._id, text, { kind: 'air', by: user._id })
    return null
  },
})

/** Everything about the air that both players see. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.home),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.air ?? {}
  },
})
