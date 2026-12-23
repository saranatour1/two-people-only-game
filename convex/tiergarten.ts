import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { easeBoth } from './anger'
import { requireHome } from './lib/access'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'
import * as rules from './lib/tiergarten'
import { refresh } from './sleep'

const patchRest = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (rest: rules.Rest | undefined) => rules.Rest | undefined,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ tiergarten = {} }) => {
    const { [userId]: rest, ...others } = tiergarten.rests ?? {}
    const next = change(rest)
    return {
      tiergarten: {
        ...tiergarten,
        rests: next ? { ...others, [userId]: next } : others,
      },
    }
  })

export const hooks: Hooks<'tiergarten'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const rest = household?.tiergarten?.rests?.[userId]
    await patchRest(ctx, householdId, userId, () => undefined)
    return { rest }
  },
  // A new flat does not make anyone need a break again.
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (kept?.rest) await patchRest(ctx, householdId, userId, () => kept.rest)
  },
}

/** The bench somebody sits on, as far as the server knows. */
const benchOf = ({ spot }: Doc<'users'>) =>
  spot?.place === 'town' ? rules.benchAt(spot) : null

/** The partner, if they sit on the same bench or on the next one. */
async function partnerBeside(
  ctx: MutationCtx,
  household: Doc<'households'>,
  user: Doc<'users'>,
) {
  const residents = await residentsOf(ctx, household._id)
  const partner = residents.find(({ _id }) => _id !== user._id)
  if (
    !partner?.online ||
    doingOf(partner, household, Date.now()).state !== 'free' ||
    !benchOf(partner) ||
    !partner.spot ||
    !user.spot ||
    Math.hypot(user.spot.x - partner.spot.x, user.spot.z - partner.spot.z) >
      rules.BESIDE
  )
    return null
  return partner
}

export const sitDown = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    await patchRest(ctx, household._id, user._id, (rest) =>
      rules.satDown(rest, Date.now()),
    )
    return null
  },
})

/** Once a minute, while they sit there. Anything too early changes nothing. */
export const breathe = mutation({
  args: {},
  returns: v.union(
    v.null(),
    v.object({ minutes: v.number(), together: v.boolean() }),
  ),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const bench = benchOf(user)
    const rests = household.tiergarten?.rests
    const rest = rests?.[user._id]
    const now = Date.now()
    if (!bench || !rest || rules.nextMinute(rest, now) !== 0) return null

    const minutes = rest.minutes + 1
    await patchRest(ctx, household._id, user._id, () => ({ minutes, at: now }))
    await heal(ctx, user._id, rules.EACH.health)
    await refresh(
      ctx,
      { userId: user._id, householdId: household._id },
      rules.EACH.energy,
    )
    const partner = await partnerBeside(ctx, household, user)
    if (partner) await easeBoth(ctx, household._id, rules.PEACE)
    // Side by side it is one break, written down by whoever finishes last.
    if (
      minutes === rules.MINUTES &&
      (!partner || rules.isRelaxed(rests?.[partner._id], now))
    )
      await logEvent(
        ctx,
        household._id,
        rules.memory(name, bench.sees, partner && (partner.name ?? 'Someone')),
        { kind: 'tiergarten', by: user._id },
      )
    return { minutes, together: partner !== null }
  },
})

/** Your own break. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), v.object({ minutes: v.number(), at: v.number() })),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return home.tiergarten?.rests?.[userId] ?? null
  },
})
