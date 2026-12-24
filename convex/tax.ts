import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireHome } from './lib/access'
import { arrivedIn, isHere } from './lib/arrivals'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { homeQuery, homeView } from './lib/homeView'
import { isOpenAt } from './lib/hours'
import { logEvent, patchHousehold } from './lib/house'
import { requirePet } from './lib/pet'
import { offend } from './lib/players'
import { usersIn } from './lib/residents'
import * as rules from './lib/tax'
import type { Sent, Tax } from './lib/tax'
import { addTrash } from './trash'

type Home = Doc<'households'>

/** Works from what is stored now, so two changes in one mutation both count. */
const patchTax = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (tax: Tax) => Partial<Tax>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ tax = {} }) => ({
    tax: { ...tax, ...change(tax) },
  }))

/** Says something to both, and writes it down. */
async function tell(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  text: string,
  about: { kind?: 'tax' | 'tax-form'; by?: Id<'users'>; money?: number } = {},
) {
  await patchTax(ctx, householdId, () => ({ news: { text, at: Date.now() } }))
  await logEvent(ctx, householdId, text, { kind: 'tax-form', ...about })
}

/** The year as it is now: what was earned, and by which rules it is taxed. */
function baseOf({ tax, family, residents = [] }: Home) {
  const together =
    residents.length > 1 && Boolean(tax?.together || family?.married)
  return {
    together,
    base: rules.baseOf(tax?.earned ?? {}, together),
  }
}

/** What is in the shoebox. Every line in the diary that cost money. */
async function shoebox(ctx: QueryCtx, { _id, tax }: Home) {
  const lines = await ctx.db
    .query('events')
    .withIndex('by_householdId', (q) =>
      q.eq('householdId', _id).gt('_creationTime', tax?.since ?? 0),
    )
    .order('desc')
    .take(rules.MAX_DIARY_LINES)
  return rules.receiptsIn(
    lines.map(({ _id: id, kind, text, money }) => ({ id, kind, text, money })),
  )
}

const claimsOf = (
  { tax = {}, petName }: Home,
  receipts: ReadonlyArray<rules.Receipt>,
) => rules.claimsOf(tax, receipts, petName)

/** The shredder has been. The next year starts now. */
const nextYear = ({ year = 1 }: Tax): Partial<Tax> => ({
  year: year + 1,
  since: Date.now(),
  months: undefined,
  earned: undefined,
  together: undefined,
  answers: undefined,
  piles: undefined,
  signed: undefined,
  reminders: undefined,
  remindedAt: Date.now(),
})

/** Says that the year is full, and what comes of it. */
async function yearOver(ctx: MutationCtx, household: Home) {
  const { year = 1 } = household.tax ?? {}
  await patchTax(ctx, household._id, () => ({
    reminders: undefined,
    remindedAt: Date.now(),
  }))
  await tell(
    ctx,
    household._id,
    rules.mustFile(baseOf(household).base)
      ? `Tax year ${year} is over. You have to file a tax return. The Finanzamt used the word “have”.`
      : `Tax year ${year} is over. There is money in that shoebox, if you file a tax return.`,
  )
}

/** Every shift ends up on a payslip. Called when its money arrives. */
export async function addPayslip(
  ctx: MutationCtx,
  {
    userId,
    householdId,
  }: { userId: Id<'users'>; householdId: Id<'households'> },
  { gross, net }: rules.Earned,
): Promise<void> {
  const { tax = {}, family } = (await ctx.db.get('households', householdId))!
  const before = tax.earned?.[userId] ?? { gross: 0, net: 0 }
  const months = Math.min(
    rules.MONTHS_IN_TAX_YEAR,
    (tax.months ?? 0) + rules.monthsFor(gross),
  )
  await patchTax(ctx, householdId, () => ({
    months,
    earned: {
      ...tax.earned,
      [userId]: { gross: before.gross + gross, net: before.net + net },
    },
    ...(family?.married && { together: true }),
    // What was signed before this shift is not true any more.
    signed: undefined,
  }))
  if (rules.isYearOver(tax) || !rules.isYearOver({ months })) return
  // The payslips are kept, but nobody is asked for a form they cannot see yet.
  const household = (await ctx.db.get('households', householdId))!
  if (isHere(arrivedIn(household), 'tax')) await yearOver(ctx, household)
}

/** The letter was opened, or the Finanzamt did not wait for that. */
async function settle(
  ctx: MutationCtx,
  { _id, wallet }: Home,
  sent: Sent,
  by?: { userId: Id<'users'>; name: string },
) {
  const { refund } = rules.verdictOf(sent)
  const money = refund < 0 ? -rules.payable(wallet, -refund) : refund
  await patchTax(ctx, _id, () => ({
    sent: undefined,
    reminders: undefined,
    remindedAt: Date.now(),
  }))
  await patchHousehold(ctx, { _id }, { wallet: wallet + money })
  await tell(
    ctx,
    _id,
    !by
      ? 'Nobody opened the letter from the Finanzamt. It took the money anyway.'
      : refund > 0
        ? `${by.name} opened the letter. The Finanzamt gave back €${refund}, and it sounded hurt.`
        : refund === 0
          ? `${by.name} opened the letter. Nobody owes anybody anything. That took four pages.`
          : `${by.name} opened the letter and paid the Finanzamt.`,
    { kind: 'tax', by: by?.userId, money: money || undefined },
  )
}

/** The Finanzamt has waited long enough, and fills in the form itself. */
async function guess(ctx: MutationCtx, household: Home, envelope?: Sent) {
  const { tax = {} } = household
  const now = baseOf(household)
  const sent: Sent = {
    id: crypto.randomUUID(),
    year: envelope?.year ?? tax.year ?? 1,
    by: envelope?.by ?? household.residents![0],
    base: envelope?.base ?? now.base,
    together: envelope?.together ?? now.together,
    claims: [],
    decided: true,
    guessed: true,
  }
  await patchTax(ctx, household._id, (stored) => ({
    ...(envelope ? {} : nextYear(stored)),
    reminders: undefined,
    remindedAt: Date.now(),
    sent,
  }))
  await tell(
    ctx,
    household._id,
    'The Finanzamt filed your tax return for you. It believes that you own a boat.',
  )
}

/** What the Finanzamt waits for, if it waits for anything. */
function owedBy(household: Home): 'form' | 'bill' | null {
  const { tax = {} } = household
  const { sent } = tax
  const waits = !sent
    ? rules.isYearOver(tax) && rules.mustFile(baseOf(household).base)
    : sent.decided
      ? rules.verdictOf(sent).refund < 0
      : sent.postedAt === undefined && rules.mustFile(sent.base)
  return waits ? (sent?.decided ? 'bill' : 'form') : null
}

export const hooks: Hooks<'tax'> = {
  /** Only those who owe something get letters. Everyone else is forgotten. */
  event: async (ctx, { householdId }) => {
    const household = (await ctx.db.get('households', householdId))!
    const { tax } = household
    if (!tax) return false
    const { sent, reminders = 0, remindedAt = 0 } = tax
    const now = Date.now()
    if (!owedBy(household) || now < remindedAt + rules.REMIND_EVERY_MS)
      return false
    // The year was full before there was a form for it.
    if (!sent && remindedAt === 0) await yearOver(ctx, household)
    else if (reminders < rules.MAX_REMINDERS) {
      await patchTax(ctx, householdId, () => ({
        reminders: reminders + 1,
        remindedAt: now,
      }))
      await tell(ctx, householdId, rules.REMINDERS[reminders])
    } else if (sent?.decided) await settle(ctx, household, sent)
    else await guess(ctx, household, sent)
    return true
  },
  // Everybody takes their own payslips along. The receipts stay.
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const tax = household?.tax
    if (!tax) return undefined
    const { [userId]: mine, ...earned } = tax.earned ?? {}
    await patchTax(ctx, householdId, () => ({
      earned,
      signed: undefined,
      together: undefined,
      ...(tax.sent && { sent: { ...tax.sent, said: undefined } }),
    }))
    return mine && { earned: mine }
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    const mine = kept?.earned
    if (!mine) return
    await patchTax(ctx, householdId, ({ earned }) => ({
      earned: { ...earned, [userId]: mine },
    }))
  },
}

/** Whoever lives here and is not there to be asked. */
async function partnerOf(
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
) {
  const residents = await usersIn(ctx, household._id)
  const partner = residents.find(({ _id }) => _id !== userId)
  if (!partner) return null
  const { state } = doingOf(partner, household, Date.now())
  return {
    userId: partner._id,
    name: partner.name ?? 'Your partner',
    isAround: Boolean(partner.online) && state === 'free',
  }
}

/** Fills in a field. Whatever was signed has to be signed again. */
export const fill = mutation({
  args: { field: rules.fieldValidator, option: v.number() },
  returns: v.null(),
  handler: async (ctx, { field, option }) => {
    const { household } = await requireHome(ctx)
    const options = rules.FIELDS.find(({ id }) => id === field)!.options
    if (!Object.hasOwn(options, option))
      throw new ConvexError('That is not on the form.')
    await patchTax(ctx, household._id, ({ answers }) => ({
      answers: { ...answers, [field]: option },
      signed: undefined,
    }))
    return null
  },
})

export const sort = mutation({
  args: { receipt: v.id('events'), pile: rules.pileValidator },
  returns: v.null(),
  handler: async (ctx, { receipt, pile }) => {
    const { household } = await requireHome(ctx)
    const line = await ctx.db.get('events', receipt)
    if (line?.householdId !== household._id || (line.money ?? 0) >= 0)
      throw new ConvexError('That is not one of your receipts.')
    await patchTax(ctx, household._id, ({ piles }) => ({
      piles: { ...piles, [receipt]: pile },
      signed: undefined,
    }))
    return null
  },
})

/** Signs, also for a partner who is away. The last signature seals it. */
export const sign = mutation({
  args: {
    /** What you were shown. Nobody signs something they have not read. */
    refund: v.number(),
    forPartner: v.boolean(),
  },
  returns: v.union(v.literal('waiting'), v.literal('sealed')),
  handler: async (ctx, { refund, forPartner }) => {
    const { user, household, name } = await requireHome(ctx)
    const { tax = {}, _id: householdId, residents = [] } = household
    if (!rules.isYearOver(tax))
      throw new ConvexError('The year is not over. Go to work.')
    if (tax.sent)
      throw new ConvexError('Last year first. The Finanzamt likes an order.')
    const claims = claimsOf(household, await shoebox(ctx, household))
    const { base, together } = baseOf(household)
    if (rules.sumUp(base, claims).refund !== refund)
      throw new ConvexError('Something has changed. Read it again.')
    const partner = await partnerOf(ctx, household, user._id)
    if (forPartner && partner?.isAround)
      throw new ConvexError(`${partner.name} is right here. And watching.`)
    const signed = new Set([
      ...(tax.signed ?? []),
      user._id,
      ...(forPartner && partner ? [partner.userId] : []),
    ])
    if (!residents.every((id) => signed.has(id))) {
      await patchTax(ctx, householdId, () => ({ signed: [...signed] }))
      return 'waiting'
    }
    const forged =
      forPartner && partner !== null && !tax.signed?.includes(partner.userId)
    await patchTax(ctx, householdId, (stored) => ({
      ...nextYear(stored),
      sent: {
        id: crypto.randomUUID(),
        year: stored.year ?? 1,
        by: user._id,
        base,
        together,
        claims,
        ...(forged && { forged }),
      },
    }))
    await tell(
      ctx,
      householdId,
      forged
        ? `${name} signed the tax return. Then ${name} signed it as ${partner.name}, with the tongue out.`
        : `The tax return is signed and in its envelope. ${name} licked it.`,
      { by: user._id },
    )
    return 'sealed'
  },
})

/** Into the letterbox of the Finanzamt. */
export const post = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const sent = household.tax?.sent
    if (!sent || sent.postedAt !== undefined || sent.decided)
      throw new ConvexError('There is nothing to post.')
    const { spot } = user
    const { x, z } = rules.LETTERBOX
    if (
      spot?.place !== 'town' ||
      Math.hypot(spot.x - x, spot.z - z) > rules.LETTERBOX_REACH
    )
      throw new ConvexError('The letterbox is further away than your arm.')
    const now = Date.now()
    await patchTax(ctx, household._id, () => ({
      sent: { ...sent, postedAt: now },
      reminders: undefined,
      remindedAt: now,
    }))
    await ctx.scheduler.runAt(
      now + rules.TAX_OFFICE_READS_MS,
      internal.tax.read,
      {
        householdId: household._id,
        id: sent.id,
      },
    )
    await tell(
      ctx,
      household._id,
      `${name} posted the tax return. Something behind the letterbox sighed.`,
      { by: user._id },
    )
    return null
  },
})

const DECIDED =
  'The mailbox on the landing clicked. There is a letter from the Finanzamt.'

/** Somebody at the Finanzamt has read it. All of it. */
export const read = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const sent = household?.tax?.sent
    if (sent?.id !== id || sent.questions || sent.decided) return null
    const brow = rules.browFor(sent.claims, sent.forged ?? false)
    const comes = rules.inspectorComes(brow, Math.random())
    await patchTax(ctx, householdId, () => ({
      remindedAt: Date.now(),
      sent: comes
        ? { ...sent, questions: rules.questionsFor(sent.claims, Math.random) }
        : { ...sent, decided: true },
    }))
    await tell(
      ctx,
      householdId,
      !comes
        ? DECIDED
        : isOpenAt('office', Date.now())
          ? 'Frau Quast from the Finanzamt is in your living room. Nobody let her in. She has questions.'
          : 'The Finanzamt is closed. Frau Quast is in your living room anyway. She has questions.',
    )
    return null
  },
})

/** The question she is waiting to have answered. */
function requireQuestion({ tax }: Home, index: number) {
  const sent = tax?.sent
  const question =
    sent && !sent.decided && index === (sent.answered ?? 0)
      ? sent.questions?.[index]
      : undefined
  if (!sent || !question) throw new ConvexError('She has moved on already.')
  return { sent, question }
}

/**
 * Both answer. The second one only sees where the first one is looking. Whoever
 * is on their own has to say what the pet thinks.
 */
export const answer = mutation({
  args: { index: v.number(), says: v.number() },
  returns: v.union(
    v.literal('waiting'),
    v.literal('same'),
    v.literal('different'),
  ),
  handler: async (ctx, { index, says }) => {
    const { user, household, name } = await requireHome(ctx)
    const { sent, question } = requireQuestion(household, index)
    if (user.spot?.place !== 'flat')
      throw new ConvexError('She is in your living room. You are not.')
    if (!Object.hasOwn(rules.questionOf(question).answers, says))
      throw new ConvexError('She did not catch that.')
    const partner = await partnerOf(ctx, household, user._id)
    const said = sent.said ?? {}
    const other = partner ? said[partner.userId] : undefined
    if (other === undefined && partner?.isAround) {
      if (said[user._id] !== undefined)
        throw new ConvexError(`You have had your say. Now ${partner.name}.`)
      await patchTax(ctx, household._id, () => ({
        sent: { ...sent, said: { ...said, [user._id]: says } },
      }))
      return 'waiting'
    }
    const same = says === (other ?? question.pet)
    const claims = same
      ? sent.claims
      : sent.claims.map((claim) =>
          claim.id === question.claim ? { ...claim, struck: true } : claim,
        )
    const answered = index + 1
    const decided = answered >= sent.questions!.length
    await patchTax(ctx, household._id, () => ({
      remindedAt: Date.now(),
      sent: {
        ...sent,
        claims,
        answered,
        said: undefined,
        ...(decided && { decided }),
      },
    }))
    if (!decided) return same ? 'same' : 'different'
    const struck = claims.filter((claim) => claim.struck).length
    if (struck > 1 && isHere(arrivedIn(household), 'police'))
      await offend(ctx, sent.by, 'tax')
    await tell(
      ctx,
      household._id,
      struck === 0
        ? `Frau Quast believed every word. ${name} does not believe that. There is a letter in the mailbox.`
        : 'Frau Quast has seen enough. There is a letter in the mailbox.',
      { by: user._id },
    )
    return same ? 'same' : 'different'
  },
})

/** The pet knows what to say. It only tells somebody who has nobody else. */
export const lookAtPet = mutation({
  args: { index: v.number() },
  returns: v.string(),
  handler: async (ctx, { index }) => {
    const { user, household } = await requireHome(ctx)
    const { question } = requireQuestion(household, index)
    const { petName } = household
    requirePet(household)
    const partner = await partnerOf(ctx, household, user._id)
    if (partner?.isAround) return `${petName} looks at ${partner.name}.`
    return rules
      .questionOf(question)
      .answers[question.pet].hint.replaceAll('{who}', () => petName)
  },
})

/** Opens the letter, and takes the money or pays it. */
export const open = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx)
    const sent = household.tax?.sent
    if (sent?.id !== id || !sent.decided) return null
    await settle(ctx, household, sent, { userId: user._id, name })
    await addTrash(ctx, household._id, 'envelope')
    return null
  },
})

/** The flat of the caller, without reading `users`. */
async function myFlat(ctx: QueryCtx, householdId: Id<'households'>) {
  const userId = await getAuthUserId(ctx)
  const flat = await ctx.db.get('households', householdId)
  return userId && flat?.residents?.includes(userId) ? flat : null
}

/** The tax year of a flat. Never tells what the inspector heard, only hints. */
export const view = homeView({
  returns: v.object({
    year: v.number(),
    months: v.number(),
    earned: v.record(v.id('users'), rules.earnedValidator),
    base: rules.baseValidator,
    together: v.boolean(),
    answers: rules.answersValidator,
    piles: v.record(v.string(), rules.pileValidator),
    signed: v.array(v.id('users')),
    sent: v.union(
      v.null(),
      rules.sentValidator.omit('questions', 'said', 'answered').extend({
        question: v.union(
          v.null(),
          v.object({
            index: v.number(),
            of: v.number(),
            id: v.string(),
            claim: v.optional(v.string()),
            said: v.array(v.id('users')),
            /** What whoever answered first is doing now, for the other. */
            hint: v.union(v.null(), v.string()),
          }),
        ),
      }),
    ),
    news: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
    /** For the calendar: what is late after which moment. */
    due: v.union(
      v.null(),
      v.object({
        what: v.union(v.literal('form'), v.literal('bill')),
        at: v.number(),
      }),
    ),
  }),
  of: (flat) => {
    const { tax = {} } = flat
    const { sent, news } = tax
    const what = owedBy(flat)
    return {
      year: tax.year ?? 1,
      months: tax.months ?? 0,
      earned: tax.earned ?? {},
      ...baseOf(flat),
      answers: tax.answers ?? {},
      piles: tax.piles ?? {},
      signed: tax.signed ?? [],
      sent: sent ? shown(sent) : null,
      news: news ?? null,
      due: what && tax.remindedAt ? { what, at: rules.lateAt(tax) } : null,
    }
  },
})
export const current = homeQuery(view)

function shown({ questions, said = {}, answered: index = 0, ...sent }: Sent) {
  const question = sent.decided ? undefined : questions?.[index]
  const [first] = Object.values(said)
  return {
    ...sent,
    question: question
      ? {
          index,
          of: questions!.length,
          id: question.id,
          claim: question.claim,
          said: Object.keys(said) as Array<Id<'users'>>,
          hint:
            first === undefined
              ? null
              : rules.questionOf(question).answers[first].hint,
        }
      : null,
  }
}

/** What is in the shoebox. Only read while somebody has the lid off. */
export const receipts = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), v.array(rules.receiptValidator)),
  handler: async (ctx, { householdId }) => {
    const flat = await myFlat(ctx, householdId)
    return flat && (await shoebox(ctx, flat))
  },
})
