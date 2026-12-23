import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { inNames } from './lib/people'
import { residentsOf } from './lib/residents'
import * as rules from './lib/trash'
import { payable } from './lib/trouble'
import { jobDone } from './settle'

export const hooks: Hooks<'trash'> = {}

/** Something a player used up. Any feature can call it. A full pile takes no more. */
export const addTrash = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  piece: rules.PieceId,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ trash }) => ({
    trash: rules.withPiece(trash ?? {}, piece, Date.now()),
  }))

/** Home, free, and downstairs at the bins. */
async function requireAtBins(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  const { spot } = caller.user
  if (spot?.place !== 'town' || !rules.isNear(spot))
    throw new ConvexError('Get a bit closer.')
  return caller
}

export const sort = mutation({
  args: { piece: rules.pieceValidator, bin: rules.binValidator },
  returns: v.object({ right: v.boolean() }),
  handler: async (ctx, { piece, bin }) => {
    const { user, household } = await requireAtBins(ctx)
    const before = household.trash ?? {}
    const done = rules.sorted(before, piece, bin, Date.now())
    if (!done) throw new ConvexError('That is gone already.')
    const { trash, right, paid } = done
    if (trash.pile?.length === 0)
      await jobDone(ctx, household._id, user._id, 'trash')
    const { checkAt } = trash
    if (checkAt !== undefined && checkAt !== before.checkAt)
      await ctx.scheduler.runAt(checkAt, internal.trash.inspect, {
        householdId: household._id,
        checkAt,
      })
    if (!paid) {
      await patchHousehold(ctx, household, { trash })
      return { right }
    }
    const text = inNames(
      `${rules.ROW} in a row in the right bin. Herr Brammer shook your hand. There was money in it.`,
      household.people?.changed,
    )
    await patchHousehold(ctx, household, {
      wallet: household.wallet + rules.ROW_PAYS,
      trash: { ...trash, said: { text, at: Date.now() } },
    })
    await logEvent(ctx, household._id, text, {
      kind: 'trash',
      by: user._id,
      money: rules.ROW_PAYS,
    })
    return { right }
  },
})

/** Fishes a mistake out again, before Herr Brammer sees it. */
export const takeOut = mutation({
  args: { piece: rules.pieceValidator, bin: rules.binValidator },
  returns: v.null(),
  handler: async (ctx, wrong) => {
    const { household } = await requireAtBins(ctx)
    const trash = rules.takenOut(household.trash ?? {}, wrong, Date.now())
    if (!trash) throw new ConvexError('That is gone already.')
    await patchHousehold(ctx, household, { trash })
    return null
  },
})

export const inspect = internalMutation({
  args: { householdId: v.id('households'), checkAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, checkAt }) => {
    const household = await ctx.db.get('households', householdId)
    const { trash } = household ?? {}
    if (!household || trash?.checkAt !== checkAt || !trash.wrong?.length)
      return null
    const now = Date.now()
    const residents = await residentsOf(ctx, householdId)
    const someoneIsUp = residents.some(
      (one) => one.online && doingOf(one, household, now).state === 'free',
    )
    // He only looks while somebody could have done something about it. The next
    // mistake makes him come again.
    if (!someoneIsUp) {
      await patchHousehold(ctx, household, {
        trash: { ...trash, checkAt: undefined },
      })
      return null
    }
    const { trash: after, fine } = rules.inspected(trash, now)
    const money = payable(household.wallet, fine)
    const text = inNames(rules.report(trash.wrong), household.people?.changed)
    await patchHousehold(ctx, household, {
      wallet: household.wallet - money,
      trash: {
        ...after,
        said: { text: money > 0 ? `${text} −€${money}` : text, at: now },
      },
    })
    await logEvent(ctx, householdId, text, {
      kind: 'trash',
      ...(money > 0 && { money: -money }),
    })
    return null
  },
})

/** Everything about the bins that both players see. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.home),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.trash ?? {}
  },
})
