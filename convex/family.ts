import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import * as rules from './lib/family'
import type { Ask, Family } from './lib/family'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import { cleanName } from './lib/people'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'

export const hooks: Hooks<'family'> = {
  // A marriage needs both of them. The child stays where its bed is.
  movingOut: async (ctx, { householdId }) => {
    await patchFamily(ctx, householdId, () => ({
      ask: undefined,
      engaged: undefined,
      vow: undefined,
      married: undefined,
    }))
    return undefined
  },
  event: async (ctx, { userId, householdId }) => {
    const { family, petName } = (await ctx.db.get('households', householdId))!
    const child = family?.child
    if (!child) return false
    const now = Date.now()
    const { text, money } = rules.prankFor(
      rules.joyNow(child, now),
      Math.random(),
    )
    let moved = 0
    await patchHousehold(ctx, { _id: householdId }, ({ wallet }) => {
      moved = Math.max(money, -wallet)
      return { wallet: wallet + moved }
    })
    await tell(
      ctx,
      householdId,
      text
        .replaceAll('{child}', () => child.name)
        .replaceAll('{pet}', () => petName),
      { kind: 'child', by: userId, money: moved || undefined },
    )
    return true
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

export const askForChild = mutation({
  args: { name: v.string(), color: v.string() },
  returns: v.null(),
  handler: async (ctx, { name: raw, color }) => {
    const name = cleanName(raw)
    if (!name) throw new ConvexError('It needs a name you can shout.')
    if (!rules.isChildColor(color)) throw new ConvexError('Pick a color.')
    const { household } = await ask(ctx, { kind: 'child', name, color })
    const { married, child, coming } = household.family ?? {}
    if (child || coming) throw new ConvexError('One is plenty. Ask anybody.')
    if (!married)
      throw new ConvexError('The youth office wants to see a certificate.')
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
      case 'child': {
        const at = now + rules.COMING_MS
        const { name: called, color } = question
        await patchFamily(ctx, _id, () => ({
          coming: { name: called, color, at },
        }))
        await ctx.scheduler.runAt(at, internal.family.arrive, {
          householdId: _id,
          at,
        })
        await tell(
          ctx,
          _id,
          `You two are getting a child. ${called} is on the way, with a suitcase.`,
          about,
        )
        break
      }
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

export const arrive = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await ctx.db.get('households', householdId)
    const coming = household?.family?.coming
    if (coming?.at !== at) return null
    await patchFamily(ctx, householdId, () => ({
      coming: undefined,
      child: rules.newChild(coming, Date.now(), Math.random),
    }))
    await tell(
      ctx,
      householdId,
      `${coming.name} has moved in and picked a corner. ${household!.petName} is thinking about it.`,
      { kind: 'child' },
    )
    return null
  },
})

const oneOf = <T>(lines: ReadonlyArray<T>) =>
  lines[Math.floor(Math.random() * lines.length)]

async function requireChild(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  const child = caller.household.family?.child
  if (!child) throw new ConvexError('There is no child here.')
  if (caller.user.spot?.place !== 'flat')
    throw new ConvexError(`${child.name} is at home.`)
  return { ...caller, child }
}

/** Asks what it wants. It answers, in its way. */
export const listen = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const { child } = await requireChild(ctx)
    const now = Date.now()
    const age = rules.ageOf(child.since, now)
    return oneOf(
      child.wish.from <= now
        ? rules.HINTS[child.wish.kind][age]
        : rules.CHAT[age],
    )
  },
})

/** Does something with the child, and hopes that it was the right thing. */
export const tend = mutation({
  args: { what: rules.wishValidator },
  returns: v.object({ says: v.string(), liked: v.boolean() }),
  handler: async (ctx, { what }) => {
    const { user, household, name, child } = await requireChild(ctx)
    const { child: after, came } = rules.tended(
      child,
      what,
      Date.now(),
      Math.random,
    )
    if (came === 'nothing') return { says: rules.CONTENT[what], liked: false }
    // It only eats the sandwich if it wanted one.
    if (came === 'granted' && what === 'eat')
      await pay(ctx, household, rules.SANDWICH)
    await patchFamily(ctx, household._id, () => ({ child: after }))
    if (came === 'wrong') return { says: oneOf(rules.WRONG), liked: false }
    await heal(ctx, user._id, 5)
    await logEvent(
      ctx,
      household._id,
      {
        eat: `${name} made ${child.name} a sandwich. The crusts are gone.`,
        play: `${name} lost to ${child.name}. Three times.`,
        story: `${name} told ${child.name} a story. Everyone survived.`,
        help: `${name} helped ${child.name}. They both learned something.`,
      }[what],
      {
        kind: 'child',
        by: user._id,
        ...(what === 'eat' && { money: -rules.SANDWICH }),
      },
    )
    return { says: rules.GRANTED[what], liked: true }
  },
})

const withoutWish = ({ wish, ...child }: rules.Child) => ({
  ...child,
  wishFrom: wish.from,
})

/** The family of a flat. Never reads `users`, and never tells what it wants. */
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
      coming: v.union(v.null(), v.object({ name: v.string(), at: v.number() })),
      child: v.union(
        v.null(),
        rules.childValidator.omit('wish').extend({ wishFrom: v.number() }),
      ),
      news: v.union(v.null(), rules.newsValidator),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const flat = await ctx.db.get('households', householdId)
    if (!userId || !flat?.residents?.includes(userId)) return null
    const family = flat.family ?? {}
    const { ask: open, engaged, vow, married, coming, news } = family
    const { child } = family
    return {
      taxClass: rules.taxClassOf(family, userId, flat.residents.length),
      ask: open ?? null,
      engaged: engaged ?? null,
      vow: vow ?? null,
      married: married ?? null,
      coming: coming ? { name: coming.name, at: coming.at } : null,
      child: child ? withoutWish(child) : null,
      news: news ?? null,
    }
  },
})
