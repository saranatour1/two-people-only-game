import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { easeBoth } from './anger'
import { requireHome } from './lib/access'
import { doingOf } from './lib/doing'
import * as rules from './lib/doner'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'
import { refresh } from './sleep'
import { addTrash } from './trash'

type Home = NonNullable<Doc<'households'>['doner']>
type Eater = NonNullable<Home['players']>[Id<'users'>]

const patchDoner = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (doner: Home) => Partial<Home>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ doner = {} }) => ({
    doner: { ...doner, ...change(doner) },
  }))

const patchEater = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: Partial<Eater>,
) =>
  patchDoner(ctx, householdId, ({ players }) => ({
    players: { ...players, [userId]: { ...players?.[userId], ...change } },
  }))

/** Somebody had a meal of any kind, and is full for a while. */
export const hasEaten = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
) =>
  patchEater(ctx, householdId, userId, {
    ate: { at: Date.now(), garlic: false },
  })

export const hooks: Hooks<'doner'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const ate = household?.doner?.players?.[userId]?.ate
    await patchDoner(ctx, householdId, ({ players }) => {
      const { [userId]: _, ...others } = players ?? {}
      return { players: others }
    })
    return { ateAt: ate?.at }
  },
  // A new flat does not make anyone hungry again.
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (kept?.ateAt !== undefined)
      await patchEater(ctx, householdId, userId, {
        ate: { at: kept.ateAt, garlic: false },
      })
  },
}

/** The partner, if they are up and close enough to share a table. */
export async function partnerBeside(
  ctx: MutationCtx,
  household: Doc<'households'>,
  user: Doc<'users'>,
) {
  const residents = await residentsOf(ctx, household._id)
  const partner = residents.find(({ _id }) => _id !== user._id)
  const [here, there] = [user.spot, partner?.spot]
  if (
    !partner?.online ||
    doingOf(partner, household, Date.now()).state !== 'free' ||
    !here ||
    !there ||
    here.place !== there.place ||
    Math.hypot(here.x - there.x, here.z - there.z) > rules.NEAR_EACH_OTHER
  )
    return null
  return partner
}

export const order = mutation({
  args: { shop: rules.shopValidator, order: rules.orderValidator },
  returns: v.null(),
  handler: async (ctx, { shop, order }) => {
    const { user, household, name } = await requireHome(ctx)
    const { x, z, name: shopName } = rules.SHOPS[shop]
    const { spot } = user
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - x, spot.z - z) > rules.REACH
    )
      throw new ConvexError('You are too far from the counter.')
    const { players, stamps } = household.doner ?? {}
    if (players?.[user._id]?.doner)
      throw new ConvexError('You still have a döner. One after the other.')
    const free = rules.isFree(stamps)
    const price = free ? 0 : rules.priceOf(order)
    if (household.wallet < price)
      throw new ConvexError(`You are €${price - household.wallet} short.`)
    const now = Date.now()
    await patchHousehold(ctx, household, { wallet: household.wallet - price })
    await patchDoner(ctx, household._id, () => ({
      stamps: rules.stampsAfter(stamps),
      last: { shop, at: now },
    }))
    await patchEater(ctx, household._id, user._id, {
      doner: { order: rules.tidy(order), shop, madeAt: now },
    })
    await logEvent(
      ctx,
      household._id,
      free
        ? `${name} handed in a full stamp card at ${shopName}. The döner was free.`
        : `${name} bought a döner at ${shopName}.`,
      { kind: 'doner', by: user._id, ...(price > 0 && { money: -price }) },
    )
    return null
  },
})

export const eat = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const players = household.doner?.players
    const { doner, ate } = players?.[user._id] ?? {}
    if (!doner) throw new ConvexError('You have no döner.')
    const now = Date.now()
    if (rules.fullFor(ate, now) > 0)
      throw new ConvexError('You are still full. Give it to your partner.')
    const who = { userId: user._id, householdId: household._id }
    const does = rules.isWarm(doner, now) ? rules.WARM : rules.COLD
    await heal(ctx, user._id, does.health)
    await refresh(ctx, who, does.energy)

    const partner = await partnerBeside(ctx, household, user)
    const theirs = partner && players?.[partner._id]?.ate
    const together = rules.isTogether(theirs ?? undefined, now)
    const garlic = doner.order.sauces.includes('garlic')
    await patchEater(ctx, household._id, user._id, {
      doner: undefined,
      ate: { at: now, garlic },
    })
    if (together) await easeBoth(ctx, household._id, rules.PEACE)
    const text = rules.verdict(
      { name, garlic },
      partner && {
        name: partner.name ?? 'Someone',
        garlic: together && theirs ? theirs.garlic : null,
      },
    )
    await patchDoner(ctx, household._id, () => ({ said: { text, at: now } }))
    if (together)
      await logEvent(ctx, household._id, text, { kind: 'doner', by: user._id })
    // In town there is a bin at the counter.
    if (user.spot?.place === 'flat') await addTrash(ctx, household._id, 'foil')
    return null
  },
})

/** Hands it over, for someone who is hungry or loved. */
export const give = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const players = household.doner?.players
    const doner = players?.[user._id]?.doner
    if (!doner) throw new ConvexError('You have no döner.')
    const partner = await partnerBeside(ctx, household, user)
    if (!partner) throw new ConvexError('Your partner is too far away.')
    if (players?.[partner._id]?.doner)
      throw new ConvexError(`${partner.name ?? 'Your partner'} has one.`)
    await patchEater(ctx, household._id, user._id, { doner: undefined })
    await patchEater(ctx, household._id, partner._id, { doner })
    return null
  },
})

/** Both players' döner and the stamp card. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.home),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.doner ?? {}
  },
})
