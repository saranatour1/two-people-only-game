import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import * as rules from './lib/family'
import type { Ask, Family } from './lib/family'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { residentsOf } from './lib/residents'

export const hooks: Hooks<'family'> = {
  // A marriage needs both of them.
  movingOut: async (ctx, { householdId }) => {
    await patchFamily(ctx, householdId, () => ({
      ask: undefined,
      engaged: undefined,
      vow: undefined,
      married: undefined,
    }))
    return undefined
  },
}

/** Works from what is stored now, so two changes in one mutation both count. */
const patchFamily = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (family: Family) => Partial<Family>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ family = {} }) => ({
    family: { ...family, ...change(family) },
  }))

/** Says something to both, and writes it down. */
async function tell(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  about: { kind: string; by?: Id<'users'>; money?: number },
  wedding?: boolean,
) {
  await patchFamily(ctx, householdId, () => ({
    news: { text, at: Date.now(), ...(wedding && { wedding }) },
  }))
  await logEvent(ctx, householdId, text, about)
}

async function requirePartner(
  ctx: MutationCtx,
  household: Doc<'households'>,
  userId: Id<'users'>,
) {
  const residents = await residentsOf(ctx, household._id)
  const partner = residents.find(({ _id }) => _id !== userId)
  if (!partner) throw new ConvexError('That takes two of you.')
  return { partner, theirName: partner.name ?? 'Your partner' }
}

async function pay(
  ctx: MutationCtx,
  household: Doc<'households'>,
  price: number,
) {
  await patchHousehold(ctx, household, ({ wallet }) => {
    if (wallet < price)
      throw new ConvexError(`You are €${price - wallet} short.`)
    return { wallet: wallet - price }
  })
}

type Question = Ask extends infer One
  ? One extends Ask
    ? Omit<One, 'id' | 'by'>
    : never
  : never

/** Asks the partner something. They answer when they like, or not at all. */
async function ask(ctx: MutationCtx, question: Question) {
  const { user, household, name } = await requireHousehold(ctx)
  const { theirName } = await requirePartner(ctx, household, user._id)
  if (household.family?.ask)
    throw new ConvexError('One question at a time. There is one open.')
  await patchFamily(ctx, household._id, () => ({
    ask: { ...question, id: crypto.randomUUID(), by: user._id } as Ask,
  }))
  return { user, household, name, theirName }
}

export const propose = mutation({
  args: { why: v.union(v.literal('love'), v.literal('tax')) },
  returns: v.null(),
  handler: async (ctx, { why }) => {
    const { user, household, name, theirName } = await ask(ctx, {
      kind: 'marry',
      why,
    })
    if (household.family?.married)
      throw new ConvexError('You are married. To each other, even.')
    if (household.family?.engaged)
      throw new ConvexError('You are engaged. Off to the registry office.')
    await pay(ctx, household, rules.RING)
    await logEvent(
      ctx,
      household._id,
      `${name} asked ${theirName} to marry them, ${rules.WHYS[why].says}.`,
      { kind: 'family', by: user._id, money: -rules.RING },
    )
    return null
  },
})

/** Asks for III and V, with `mine` for whoever asks, or back to IV and IV. */
export const askForClasses = mutation({
  args: { mine: v.union(v.literal('III'), v.literal('IV'), v.literal('V')) },
  returns: v.null(),
  handler: async (ctx, { mine }) => {
    const { user, household } = await requireHousehold(ctx)
    const { partner } = await requirePartner(ctx, household, user._id)
    const { married } = household.family ?? {}
    if (!married) throw new ConvexError('That is for married people.')
    const top =
      mine === 'IV' ? undefined : mine === 'III' ? user._id : partner._id
    if (married.top === top) throw new ConvexError('You have that already.')
    await ask(ctx, { kind: 'classes', ...(top && { top }) })
    return null
  },
})

export const askToPart = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await ask(ctx, { kind: 'part' })
    const { married, engaged } = household.family ?? {}
    if (!married && !engaged) throw new ConvexError('There is nothing to end.')
    return null
  },
})

export const takeBack = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
    if (household.family?.ask?.by === user._id)
      await patchFamily(ctx, household._id, () => ({ ask: undefined }))
    return null
  },
})

/** Yes, or not now. Saying no costs nothing and is not held against anyone. */
export const answer = mutation({
  args: { id: v.string(), yes: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, yes }) => {
    const { user, household, name } = await requireHousehold(ctx)
    const { theirName } = await requirePartner(ctx, household, user._id)
    const question = household.family?.ask
    if (question?.id !== id || question.by === user._id)
      throw new ConvexError('That question is gone.')
    const { _id } = household
    await patchFamily(ctx, _id, () => ({ ask: undefined }))
    const about = { kind: 'family', by: user._id }
    if (!yes) {
      await tell(ctx, _id, `${name} said: not now.`, about)
      return null
    }
    const now = Date.now()
    switch (question.kind) {
      case 'marry':
        await patchFamily(ctx, _id, () => ({
          engaged: { why: question.why, at: now },
        }))
        await tell(
          ctx,
          _id,
          `${name} said yes. The registry office in town is open.`,
          about,
        )
        break
      case 'classes': {
        const { top } = question
        await patchFamily(ctx, _id, ({ married }) => ({
          married: married && { ...married, top },
        }))
        await tell(
          ctx,
          _id,
          !top
            ? 'You are both in tax class IV again. Peace.'
            : `${top === user._id ? name : theirName} is in tax class III now, and ${top === user._id ? theirName : name} in V.`,
          about,
        )
        break
      }
      case 'part':
        await patchFamily(ctx, _id, () => ({
          married: undefined,
          engaged: undefined,
          vow: undefined,
        }))
        await tell(
          ctx,
          _id,
          `${name} and ${theirName} are single again. Nobody has to move.`,
          about,
        )
    }
    return null
  },
})

/** At the registry office. It takes two, close together in every sense. */
export const sayYes = mutation({
  args: {},
  returns: v.union(v.literal('waiting'), v.literal('married')),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { partner, theirName } = await requirePartner(
      ctx,
      household,
      user._id,
    )
    const { engaged, vow } = household.family ?? {}
    if (!engaged) throw new ConvexError('Ask them first. At home, nicely.')
    const { spot } = user
    const away = spot
      ? Math.hypot(spot.x - rules.REGISTRY.x, spot.z - rules.REGISTRY.z)
      : Infinity
    if (spot?.place !== 'town' || away > rules.REGISTRY_REACH)
      throw new ConvexError('Come up to the door.')
    if (household.wallet < rules.REGISTRY_FEE)
      throw new ConvexError(
        `The certificate costs €${rules.REGISTRY_FEE}. Love is free.`,
      )
    const now = Date.now()
    if (vow?.by !== partner._id || now - vow.at > rules.VOW_MS) {
      await patchFamily(ctx, household._id, () => ({
        vow: { by: user._id, at: now },
      }))
      return 'waiting'
    }
    await pay(ctx, household, rules.REGISTRY_FEE)
    await patchFamily(ctx, household._id, () => ({
      engaged: undefined,
      vow: undefined,
      married: { why: engaged.why, at: now },
    }))
    await tell(
      ctx,
      household._id,
      `${theirName} and ${name} are married, ${rules.WHYS[engaged.why].says}. Tax class IV for both.`,
      { kind: 'family', by: user._id, money: -rules.REGISTRY_FEE },
      true,
    )
    return 'married'
  },
})

/** The family of a flat. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      taxClass: rules.taxClassValidator,
      ask: v.union(v.null(), rules.askValidator),
      engaged: v.union(
        v.null(),
        v.object({ why: rules.whyValidator, at: v.number() }),
      ),
      vow: v.union(v.null(), v.object({ by: v.id('users'), at: v.number() })),
      married: v.union(
        v.null(),
        v.object({
          why: rules.whyValidator,
          at: v.number(),
          top: v.optional(v.id('users')),
        }),
      ),
      news: v.union(v.null(), rules.newsValidator),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const flat = await ctx.db.get('households', householdId)
    if (!userId || !flat?.residents?.includes(userId)) return null
    const family = flat.family ?? {}
    const { ask: open, engaged, vow, married, news } = family
    return {
      taxClass: rules.taxClassOf(family, userId, flat.residents.length),
      ask: open ?? null,
      engaged: engaged ?? null,
      vow: vow ?? null,
      married: married ?? null,
      news: news ?? null,
    }
  },
})
