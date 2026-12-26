import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { requireHome } from '../lib/access'
import { doingOf } from '../lib/doing'
import type { Hooks } from '../lib/features'
import { internalMutation, mutation } from '../lib/functions'
import { logEvent } from '../lib/house'
import { withFlatsNames } from '../lib/people'
import * as rules from '../lib/trash'
import { payable } from '../lib/trouble'
import { jobDone } from './settle'
import { homeQuery, homeView } from '../lib/homeView'
import { playersIn } from '../lib/users'
import { getHousehold, patchHousehold } from '../lib/household'

export const hooks: Hooks<'trash'> = {}

export async function addTrash(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  ...pieces: Array<rules.PieceId>
) {
  if (pieces.length > 0)
    await patchHousehold(ctx, { _id: householdId }, 'trash', ({ trash }) => ({
      trash: rules.withPieces(trash ?? {}, pieces),
    }))
}

export async function awaitInspection(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  before: rules.Trash,
  { checkAt }: rules.Trash,
) {
  if (checkAt !== undefined && checkAt !== before.checkAt)
    await ctx.scheduler.runAt(checkAt, internal.model.trash.inspect, {
      householdId,
      checkAt,
    })
}

async function requireAtBins(ctx: MutationCtx) {
  const caller = await requireHome(ctx, 'trash', 'people')
  const { spot } = caller.user
  if (spot?.place !== 'town' || !rules.isNear(spot))
    throw new ConvexError('Get a bit closer.')
  return caller
}

const sort = mutation({
  args: { piece: rules.pieceValidator, bin: rules.binValidator },
  handler: async (ctx, { piece, bin }) => {
    const { user, household } = await requireAtBins(ctx)
    const before = household.trash ?? {}
    const done = rules.putInBin(before, piece, bin, Date.now())
    if (!done) throw new ConvexError('That is gone already.')
    const { trash, right, paid } = done
    if (trash.pile?.length === 0)
      await jobDone(ctx, household._id, user._id, 'trash')
    await awaitInspection(ctx, household._id, before, trash)
    if (!paid) {
      await patchHousehold(ctx, household, { trash })
      return { right }
    }
    const text = withFlatsNames(
      `${rules.RIGHT_IN_A_ROW_TO_MOVE_HIM} in a row in the right bin. Herr Brammer shook your hand. There was money in it.`,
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

const takeOut = mutation({
  args: { piece: rules.pieceValidator, bin: rules.binValidator },
  handler: async (ctx, wrong) => {
    const { household } = await requireAtBins(ctx)
    const trash = rules.takenOutOfBin(household.trash ?? {}, wrong)
    if (!trash) throw new ConvexError('That is gone already.')
    await patchHousehold(ctx, household, { trash })
    return null
  },
})

export const inspect = internalMutation({
  args: { householdId: v.id('households'), checkAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, checkAt }) => {
    const household = await getHousehold(
      ctx,
      householdId,
      'players',
      'trash',
      'people',
    )
    const { trash } = household ?? {}
    if (!household || trash?.checkAt !== checkAt || !trash.wrong?.length)
      return null
    const now = Date.now()
    const residents = await playersIn(ctx, householdId)
    const someoneIsUp = residents.some(
      (one) => one.online && doingOf(one, household, now).state === 'free',
    )
    if (!someoneIsUp) {
      await patchHousehold(ctx, household, {
        trash: { ...trash, checkAt: undefined },
      })
      return null
    }
    const { trash: after, fine } = rules.afterInspection(trash)
    const money = payable(household.wallet, fine)
    const text = withFlatsNames(
      rules.inspectionReport(trash.wrong),
      household.people?.changed,
    )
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

export const view = homeView((home) => rules.trashForBrowser(home.trash ?? {}))
const current = homeQuery(view)

export const trashApi = { sort, takeOut, current }
