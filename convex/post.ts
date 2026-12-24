import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireOpen } from './lib/access'
import { addToSupplies } from './lib/catalog'
import { doingOf } from './lib/doing'
import { mutation } from './lib/functions'
import { homeView } from './lib/homeView'
import { isOpenAt } from './lib/hours'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/post'
import { residentsOf, usersIn } from './lib/residents'
import { receiptText } from './lib/store'

/**
 * The courier may take a box to the post office instead. True if so, and
 * then it is no longer on its way. Never while nobody is there to hear of it.
 */
export async function missed(
  ctx: MutationCtx,
  household: Doc<'households'>,
  id: string,
  itemIds: ReadonlyArray<string>,
): Promise<boolean> {
  const now = Date.now()
  // He would have to keep it until somebody is there to take it.
  if (!isOpenAt('post', now)) return false
  const isUp = (user: Doc<'users'>) =>
    user.online === true && doingOf(user, household, now).state === 'free'
  if (!(await usersIn(ctx, household._id)).some(isUp)) return false
  if (!rules.isMissed(household, itemIds, now, Math.random)) return false
  // Only now, because it collides with every step that somebody takes.
  const wasIn = (await residentsOf(ctx, household._id)).some(
    (user) => isUp(user) && user.spot?.place === 'flat',
  )
  const [itemId, ...more] = itemIds
  await patchHousehold(ctx, household, ({ deliveries }) => ({
    deliveries: deliveries.filter((parcel) => parcel.id !== id),
    post: {
      waiting: {
        itemId,
        ...(more.length > 0 && { more }),
        says: rules.excuse(wasIn, Math.random),
      },
      missedAt: now,
    },
  }))
  await logEvent(
    ctx,
    household._id,
    `${wasIn ? 'The courier says that nobody was at home. Somebody was.' : 'The courier came and nobody was at home.'} Waiting at the post office: ${receiptText(itemIds, household.species)}.`,
    { kind: 'missed' },
  )
  return true
}

/**
 * Hands the parcel over at the counter. It belongs to both, so either can go.
 * `itemId` is what they can carry, and the rest goes to the front door.
 */
export const collect = mutation({
  args: {},
  returns: v.object({ itemId: v.string() }),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { spot } = user
    const { x, z } = rules.POST_OFFICE
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - x, spot.z - z) > rules.POST_COUNTER_REACH_M
    )
      throw new ConvexError('You are too far from the counter.')
    requireOpen('post')
    const { waiting, missedAt } = household.post ?? {}
    if (!waiting) throw new ConvexError('Your partner was faster.')
    const itemIds = rules.waitingIn({ waiting })
    await patchHousehold(ctx, household, ({ inventory }) => ({
      post: { missedAt },
      inventory: addToSupplies(inventory, itemIds),
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} rescued a parcel from the post office: ${receiptText(itemIds, household.species)}.`,
      { kind: 'delivery', by: user._id },
    )
    return { itemId: waiting.itemId }
  },
})

/** What waits at the post office, for both of you. */
export const view = homeView({
  returns: rules.home,
  of: ({ post }) => post ?? {},
})
