import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { homeTimeIn, requireHome, requireOpen } from '../lib/access'
import { addToSupplies } from '../lib/catalog'
import { doingOf } from '../lib/doing'
import { mutation } from '../lib/functions'
import { homeView } from '../lib/homeView'
import { isOpenAt } from '../lib/hours'
import { logEvent } from '../lib/house'
import * as rules from '../lib/post'
import { residentsOf } from '../lib/residents'
import { receiptText } from '../lib/store'
import { playersIn } from '../lib/users'
import type { Player } from '../lib/users'
import { patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

export async function missed(
  ctx: MutationCtx,
  household: Household<'favourite' | 'needs' | 'players' | 'post'>,
  id: string,
  itemIds: ReadonlyArray<string>,
): Promise<boolean> {
  const now = Date.now()
  if (!isOpenAt('post', await homeTimeIn(ctx, household, now))) return false
  const isUp = (user: Player) =>
    user.online === true && doingOf(user, household, now).state === 'free'
  if (!(await playersIn(ctx, household._id)).some(isUp)) return false
  if (!rules.isMissed(household, itemIds, now, Math.random)) return false
  const wasIn = (await residentsOf(ctx, household._id)).some(
    (user) => isUp(user) && user.spot?.place === 'flat',
  )
  const [itemId, ...more] = itemIds
  await patchHousehold(ctx, household, 'deliveries', ({ deliveries }) => ({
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

const collect = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx, 'post')
    const { spot } = user
    const { x, z } = rules.POST_OFFICE
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - x, spot.z - z) > rules.POST_COUNTER_REACH_M
    )
      throw new ConvexError('You are too far from the counter.')
    await requireOpen(ctx, household, 'post')
    const { waiting, missedAt } = household.post ?? {}
    if (!waiting) throw new ConvexError('Your partner was faster.')
    const itemIds = rules.waitingIn({ waiting })
    await patchHousehold(ctx, household, 'inventory', ({ inventory }) => ({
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

export const view = homeView(['post'], ({ post }) => post ?? {})

export const postApi = { collect }
