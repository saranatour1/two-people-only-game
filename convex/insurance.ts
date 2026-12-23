import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { MAX_HEALTH } from './lib/health'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/insurance'
import type { Insured } from './lib/insurance'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'

type Home = Pick<Doc<'households'>, '_id' | '_creationTime' | 'insurance'>

/** Changes what the Kasse knows about one player, from what is stored now. */
const patchInsured = (
  ctx: MutationCtx,
  household: Pick<Doc<'households'>, '_id'>,
  userId: Id<'users'>,
  change: (insured: Insured) => Partial<Insured>,
) =>
  patchHousehold(ctx, household, ({ insurance }) => {
    const insured = insurance?.players?.[userId] ?? {}
    return {
      insurance: {
        ...insurance,
        players: {
          ...insurance?.players,
          [userId]: { ...insured, ...change(insured) },
        },
      },
    }
  })

/** Someone's papers, with the card that everybody starts with. */
function insuredIn(household: Home, userId: Id<'users'>) {
  const insured = household.insurance?.players?.[userId] ?? {}
  const card = rules.cardOf(insured, household._creationTime)
  const phase = rules.phaseOf(
    { card, readAt: insured.readAt, sentAt: insured.sent?.at },
    Date.now(),
  )
  return { insured, card, phase }
}

export const hooks: Hooks<'insurance'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return undefined
    const { insured, card } = insuredIn(household, userId)
    const { burst: _, ...kept } = insured
    await patchHousehold(ctx, household, ({ insurance }) => {
      const { [userId]: __, ...players } = insurance?.players ?? {}
      return { insurance: { ...insurance, players } }
    })
    return { ...kept, card }
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (kept) await patchInsured(ctx, { _id: householdId }, userId, () => kept)
  },
}

/** Home, free, and in front of the mailbox. */
async function requireMailbox(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  if (caller.user.spot?.place !== 'stairs')
    throw new ConvexError('The mailbox is out on the landing.')
  return caller
}

export const readLetter = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireMailbox(ctx)
    if (insuredIn(household, user._id).phase !== 'letter')
      throw new ConvexError('There is no letter for you.')
    await patchInsured(ctx, household, user._id, () => ({
      readAt: Date.now(),
    }))
    return null
  },
})

/** At home, with a letter that asks for a photo, and none sent so far. */
function requireWanted(household: Home, userId: Id<'users'>, name: string) {
  const { phase } = insuredIn(household, userId)
  if (phase !== 'photo')
    throw new ConvexError(`Nobody has asked for a photo of ${name}.`)
}

/** Three photos of your partner. Which one is sent is up to you. */
export const takePhotos = mutation({
  args: {},
  returns: v.array(rules.shotValidator),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const partner = (await residentsOf(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    if (!partner)
      throw new ConvexError('You live alone. There is a self-timer.')
    const theirName = partner.name ?? 'your partner'
    requireWanted(household, partner._id, theirName)
    if (user.spot?.place !== 'flat')
      throw new ConvexError('The white wardrobe is in the flat.')
    const { state } = doingOf(partner, household, Date.now())
    if (
      !partner.online ||
      state !== 'free' ||
      !partner.spot ||
      !rules.isOnMark(partner.spot)
    )
      throw new ConvexError(
        `A lovely wardrobe. ${theirName} has to stand in front of it.`,
      )
    const shots = rules.takeBurst(rules.posedAs(partner.spot), Math.random)
    await patchInsured(ctx, household, partner._id, () => ({
      burst: { by: user._id, shots },
    }))
    return shots
  },
})

/** Sends one of the photos. Your partner finds out which when the card comes. */
export const sendPhoto = mutation({
  args: { shot: rules.shotValidator },
  returns: v.null(),
  handler: async (ctx, { shot }) => {
    const { user, household, name } = await requireHome(ctx)
    const found = Object.entries(household.insurance?.players ?? {}).find(
      ([, { burst }]) => burst?.by === user._id && burst.shots.includes(shot),
    )
    if (!found) throw new ConvexError('That photo is gone. Take another one.')
    const theirId = found[0] as Id<'users'>
    const them = await ctx.db.get('users', theirId)
    const theirName = them?.name ?? 'your partner'
    requireWanted(household, theirId, theirName)
    await patchInsured(ctx, household, theirId, () => ({
      burst: undefined,
      sent: { shot, by: name, at: Date.now() },
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} sent the ${rules.KASSE} a photo of ${theirName}, and would not say which.`,
      { kind: 'insurance', by: user._id },
    )
    return null
  },
})

/** With nobody to press the button. The app chooses, and sends it right away. */
export const takeSelfie = mutation({
  args: {},
  returns: rules.shotValidator,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    requireWanted(household, user._id, 'you')
    if (!user.spot || user.spot.place !== 'flat')
      throw new ConvexError('The white wardrobe is in the flat.')
    const shot = rules.takeSelfie(Math.random)
    await patchInsured(ctx, household, user._id, () => ({
      burst: undefined,
      sent: { shot, at: Date.now() },
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} took a photo for the ${rules.KASSE} with the self-timer. The app chose it.`,
      { kind: 'insurance', by: user._id },
    )
    return shot
  },
})

/** Opens the envelope. Only now do they see themselves. */
export const openCard = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireMailbox(ctx)
    const { insured, phase } = insuredIn(household, user._id)
    const { sent } = insured
    if (phase !== 'card' || !sent)
      throw new ConvexError('The post has not been here yet.')
    await patchInsured(ctx, household, user._id, () => ({
      card: rules.nextCard(sent, Date.now()),
      readAt: undefined,
      sent: undefined,
      burst: undefined,
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} has a new health insurance card. The photo on it: ${rules.SHOTS[sent.shot].name}.`,
      { kind: 'insurance', by: user._id },
    )
    return null
  },
})

/** Shows your card at the practice, or your wallet. */
export const seeDoctor = mutation({
  args: {},
  returns: v.object({
    valid: v.boolean(),
    refund: v.number(),
    bonus: v.number(),
    healed: v.boolean(),
    paid: v.number(),
    tooSoon: v.boolean(),
  }),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    if (!user.spot || !rules.isAtPractice(user.spot))
      throw new ConvexError('The practice is on Marktstraße.')
    const now = Date.now()
    const { insured, card } = insuredIn(household, user._id)
    const { bill, treatedAt } = insured
    const health = household.players?.[user._id]?.health ?? MAX_HEALTH
    const { valid, refund, bonus, heals, fee, tooSoon } = rules.visit(
      { card, bill, treatedAt },
      health,
      now,
    )
    if (fee > household.wallet)
      throw new ConvexError(
        `Without a valid card it is €${fee}. You are €${fee - household.wallet} short.`,
      )
    const healed = heals || fee > 0
    const money = refund + bonus - fee
    if (money)
      await patchHousehold(ctx, household, ({ wallet }) => ({
        wallet: wallet + money,
      }))
    if (healed) await heal(ctx, user._id, MAX_HEALTH)
    if (healed || money)
      await patchInsured(ctx, household, user._id, () => ({
        ...(healed ? { treatedAt: now } : {}),
        ...(bonus ? { card: { ...card, checked: true } } : {}),
        ...(refund ? { bill: undefined } : {}),
        ...(fee ? { bill: { amount: fee, at: now } } : {}),
      }))
    const lines = [
      fee
        ? `${name} saw a doctor without a valid card, and paid like a private patient.`
        : '',
      refund ? `The doctor paid ${name} back.` : '',
      bonus ? `${name} had a check-up. The ${rules.KASSE} pays for that.` : '',
      healed && !fee ? `${name} feels much better.` : '',
    ].filter(Boolean)
    if (lines.length > 0)
      await logEvent(ctx, household._id, lines.join(' '), {
        kind: 'insurance',
        by: user._id,
        ...(money ? { money } : {}),
      })
    return { valid, refund, bonus, healed, paid: fee, tooSoon }
  },
})

/**
 * Both cards, and where the next ones are. Never reads `users`, and keeps a
 * photo that was sent a secret until its envelope is open.
 */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), v.record(v.id('users'), rules.shownValidator)),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const household = await ctx.db.get('households', householdId)
    if (!userId || !household?.residents?.includes(userId)) return null
    return Object.fromEntries(
      household.residents.map((id): [Id<'users'>, rules.Shown] => {
        const { readAt, sent, bill, treatedAt, burst, ...insured } =
          household.insurance?.players?.[id] ?? {}
        return [
          id,
          {
            card: rules.cardOf(insured, household._creationTime),
            readAt,
            sentAt: sent?.at,
            bill,
            treatedAt,
            burst: burst?.by === userId ? burst.shots : undefined,
          },
        ]
      }),
    )
  },
})
