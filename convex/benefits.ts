import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { requireHousehold } from './lib/access'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import {
  OBJECTION_MS,
  answered,
  fetched,
  formOf,
  formValidator,
  home,
  isOpenAgain,
  moneyDue,
  paperValidator,
  refusalOf,
} from './lib/benefits'
import type { FormId, Paper } from './lib/benefits'

// Papers are about the flat and the child in it, so they stay when one moves.
export const hooks: Hooks<'benefits'> = {}

type Benefits = Infer<typeof home>

const patchBenefits = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (benefits: Benefits) => Partial<Benefits>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ benefits = {} }) => ({
    benefits: { ...benefits, ...change(benefits) },
  }))

/** Files a paper, and lets the office think about it for a while. */
async function send(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  form: FormId,
  paper: Paper,
) {
  await patchBenefits(ctx, householdId, ({ papers }) => ({
    papers: { ...papers, [form]: paper },
  }))
  await ctx.scheduler.runAt(paper.answerAt, internal.benefits.answer, {
    householdId,
    form,
    answerAt: paper.answerAt,
  })
}

export const apply = mutation({
  args: { form: formValidator },
  returns: v.null(),
  handler: async (ctx, { form }) => {
    const { user, household, name } = await requireHousehold(ctx)
    const now = Date.now()
    if (!isOpenAgain(household.benefits?.papers?.[form], now))
      throw new ConvexError('They have that already.')
    const refusal = refusalOf(form, {
      wallet: household.wallet,
      childSince: household.family?.child?.since ?? null,
      now,
    })
    if (refusal) throw new ConvexError(refusal)
    await send(ctx, household._id, form, {
      state: 'sent',
      by: user._id,
      answerAt: now + formOf(form).takesMs,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} applied for ${formOf(form).name}. In three copies.`,
      { kind: 'benefits', by: user._id },
    )
    return null
  },
})

/** Goes to the same desk again. This time it works. */
export const objectTo = mutation({
  args: { form: formValidator },
  returns: v.null(),
  handler: async (ctx, { form }) => {
    const { user, household, name } = await requireHousehold(ctx)
    if (household.benefits?.papers?.[form]?.state !== 'refused')
      throw new ConvexError('There is nothing to object to.')
    await send(ctx, household._id, form, {
      state: 'sent',
      by: user._id,
      answerAt: Date.now() + OBJECTION_MS,
      objected: true,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} objected in writing. The writing was very neat.`,
      { kind: 'benefits', by: user._id },
    )
    return null
  },
})

export const answer = internalMutation({
  args: {
    householdId: v.id('households'),
    form: formValidator,
    answerAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { householdId, form, answerAt }) => {
    const household = await ctx.db.get('households', householdId)
    const paper = household?.benefits?.papers?.[form]
    if (paper?.state !== 'sent' || paper.answerAt !== answerAt) return null
    const now = Date.now()
    const childSince = household!.family?.child?.since ?? null
    const after = answered(form, paper, { childSince, now }, Math.random)
    const { name } = formOf(form)
    const text =
      after.state === 'granted'
        ? `${name} was approved. The letter smells of coffee.`
        : `${name} was refused. ${after.reason}`
    await patchBenefits(ctx, householdId, ({ papers }) => ({
      papers: { ...papers, [form]: after },
      news: { text, at: now },
    }))
    await logEvent(ctx, householdId, text, { kind: 'benefits' })
    return null
  },
})

/** Puts everything that waits in the wallet. */
export const fetchMoney = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHousehold(ctx)
    const now = Date.now()
    const papers = household.benefits?.papers ?? {}
    const money = moneyDue(papers, now)
    if (money === 0) throw new ConvexError('The account is empty. Tomorrow.')
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + money,
    }))
    await patchBenefits(ctx, household._id, () => ({
      papers: fetched(papers, now),
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} collected money from the state. The state sighed.`,
      { kind: 'benefits', by: user._id, money },
    )
    return null
  },
})

/** What was applied for, and how it went. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      papers: v.record(v.string(), paperValidator),
      news: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
      childSince: v.union(v.null(), v.number()),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const flat = await ctx.db.get('households', householdId)
    if (!userId || !flat?.residents?.includes(userId)) return null
    return {
      papers: flat.benefits?.papers ?? {},
      news: flat.benefits?.news ?? null,
      childSince: flat.family?.child?.since ?? null,
    }
  },
})
