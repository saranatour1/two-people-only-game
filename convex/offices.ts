import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import { MAX_PLAYERS } from './lib/catalog'
import { wages } from './lib/family'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/offices'
import { setShift } from './lib/players'
import { residentsOf } from './lib/residents'

type Office = Infer<typeof rules.home>

/** Changes the flat's papers from what is stored now, and nothing else. */
const patchOffices = (
  ctx: MutationCtx,
  household: Pick<Doc<'households'>, '_id'>,
  change: (offices: Office) => Partial<Office>,
) =>
  patchHousehold(ctx, household, ({ offices }) => ({
    offices: { ...offices, ...change(offices ?? {}) },
  }))

export const hooks: Hooks<'offices'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const permits = household?.offices?.permits ?? []
    if (!permits.includes(userId)) return undefined
    await patchOffices(ctx, { _id: householdId }, () => ({
      permits: permits.filter((id) => id !== userId),
    }))
    return { permit: true }
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (!kept?.permit) return
    await patchOffices(ctx, { _id: householdId }, ({ permits = [] }) => ({
      permits: [...permits.filter((id) => id !== userId), userId],
    }))
  },
}

const PLACES = { permit: 'permit-office', work: 'work-office' } as const

/** Home, free, and inside the office. */
async function requireInside(ctx: MutationCtx, office: rules.OfficeId) {
  const caller = await requireHome(ctx)
  if (caller.user.spot?.place !== PLACES[office])
    throw new ConvexError('You have to go there in person.')
  return caller
}

/** The same, and it is your turn at the counter. */
async function requireTurn(ctx: MutationCtx, office: rules.OfficeId) {
  const caller = await requireInside(ctx, office)
  const ticket = caller.household.offices?.tickets?.[office]
  if (!ticket) throw new ConvexError('First a number, please.')
  const state = rules.ticketState(ticket, Date.now())
  if (state === 'waiting')
    throw new ConvexError(`Number ${ticket.number} has not been called.`)
  if (state === 'missed')
    throw new ConvexError('Your number was called. You need a new one.')
  return caller
}

const without = (office: rules.OfficeId) => (offices: Office) => ({
  tickets: { ...offices.tickets, [office]: undefined },
})

/** Whether someone in the flat still has something to apply for. */
const allHavePermits = (
  offices: Office | undefined,
  residents: Array<string>,
) => residents.every((id) => (offices?.permits ?? []).some((has) => has === id))

export const takeNumber = mutation({
  args: { office: rules.officeValidator },
  returns: v.null(),
  handler: async (ctx, { office }) => {
    const { household } = await requireInside(ctx, office)
    const now = Date.now()
    const { offices } = household
    const ticket = offices?.tickets?.[office]
    if (ticket && rules.ticketState(ticket, now) !== 'missed')
      throw new ConvexError(`You already have number ${ticket.number}.`)
    // Whoever was sent home for a paper comes back with an appointment.
    const appointment = office === 'permit' && offices?.asked !== undefined
    await patchOffices(ctx, household, ({ tickets }) => ({
      tickets: { ...tickets, [office]: rules.drawTicket(now, appointment) },
    }))
    return null
  },
})

async function addPaper(
  ctx: MutationCtx,
  household: Doc<'households'>,
  paper: rules.Paper,
) {
  await patchOffices(ctx, household, ({ papers = [] }) => ({
    papers: [...papers.filter((one) => one !== paper), paper],
  }))
}

function requireNeeded(household: Doc<'households'>, paper: rules.Paper) {
  const { offices } = household
  if (offices?.readyAt !== undefined)
    throw new ConvexError('They have everything they need. Really.')
  if (offices?.papers?.includes(paper))
    throw new ConvexError('That is already in your folder.')
  if (!rules.askedFor(offices?.asked).some(({ id }) => id === paper))
    throw new ConvexError('Nobody has asked for that. Yet.')
}

/** Returns the field that is wrong, or null when the form is in the folder. */
export const fillForm = mutation({
  args: { answers: v.array(v.number()) },
  returns: v.union(v.null(), v.number()),
  handler: async (ctx, { answers }) => {
    const { household } = await requireInside(ctx, 'permit')
    requireNeeded(household, 'form')
    const wrong = rules.wrongField(answers)
    if (wrong === null) await addPaper(ctx, household, 'form')
    return wrong
  },
})

export const takePhoto = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireInside(ctx, 'permit')
    requireNeeded(household, 'photo')
    if (household.wallet < rules.PHOTO_PRICE)
      throw new ConvexError(`The booth wants €${rules.PHOTO_PRICE}.`)
    await patchHousehold(ctx, household, {
      wallet: household.wallet - rules.PHOTO_PRICE,
    })
    await addPaper(ctx, household, 'photo')
    await logEvent(
      ctx,
      household._id,
      `${name} had biometric photos taken. Nobody may see them.`,
      { kind: 'permit', by: user._id, money: -rules.PHOTO_PRICE },
    )
    return null
  },
})

/** The one thing that works from home. */
export const printAddress = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    requireNeeded(household, 'address')
    await addPaper(ctx, household, 'address')
    return null
  },
})

/** Hands in the folder at the counter. Something is always missing. */
export const handIn = mutation({
  args: {},
  returns: v.object({
    result: v.union(
      v.literal('missing'),
      v.literal('more'),
      v.literal('complete'),
    ),
    paper: v.optional(rules.paperValidator),
  }),
  handler: async (ctx) => {
    const { user, household, name } = await requireTurn(ctx, 'permit')
    const { offices, residents = [] } = household
    if (offices?.readyAt !== undefined || allHavePermits(offices, residents))
      throw new ConvexError('There is nothing left to apply for.')
    const said = rules.handIn(offices?.papers ?? [], offices?.asked)
    if (said.result === 'missing') {
      // Your turn is over, and the paper is still not there.
      await patchOffices(ctx, household, (now) => ({
        ...without('permit')(now),
        asked: now.asked ?? rules.FIRST_ASKED,
      }))
      return said
    }
    if (said.result === 'more') {
      await patchOffices(ctx, household, (now) => ({
        ...without('permit')(now),
        asked: said.asked,
      }))
      const paper = rules.PAPERS.find(({ id }) => id === said.paper)!
      await logEvent(
        ctx,
        household._id,
        `${name} handed in the folder. One thing was missing: ${paper.name}.`,
        { kind: 'permit', by: user._id },
      )
      return { result: said.result, paper: said.paper }
    }
    if (household.wallet < rules.PERMIT_FEE)
      throw new ConvexError(
        `The fee is €${rules.PERMIT_FEE}. You are €${rules.PERMIT_FEE - household.wallet} short.`,
      )
    await patchHousehold(ctx, household, {
      wallet: household.wallet - rules.PERMIT_FEE,
    })
    await patchOffices(ctx, household, (now) => ({
      ...without('permit')(now),
      readyAt: Date.now() + rules.PRINTING_MS,
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} handed in the folder. It was complete. The office needed a moment.`,
      { kind: 'permit', by: user._id, money: -rules.PERMIT_FEE },
    )
    return said
  },
})

/** Out of the box in the waiting room, for both of you at once. */
export const collectPermit = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireInside(ctx, 'permit')
    const readyAt = household.offices?.readyAt
    if (readyAt === undefined || readyAt > Date.now())
      throw new ConvexError('The box is empty. Try again later.')
    const residents = await residentsOf(ctx, household._id)
    await patchOffices(ctx, household, () => ({
      papers: undefined,
      asked: undefined,
      readyAt: undefined,
      permits: residents.map(({ _id }) => _id),
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} collected the residence permits. They fit in any wallet, unlike the folder.`,
      { kind: 'permit', by: user._id },
    )
    return null
  },
})

/** A letter that says you have been there. */
export const getLetter = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireTurn(ctx, 'work')
    requireNeeded(household, 'work')
    await addPaper(ctx, household, 'work')
    await patchOffices(ctx, household, without('work'))
    return null
  },
})

/** Ends the interview, and starts the job. */
export const takeJob = mutation({
  args: { jobId: v.string(), answer: v.number() },
  returns: v.object({ liked: v.boolean(), pay: v.number() }),
  handler: async (ctx, { jobId, answer }) => {
    const { user, household, name } = await requireTurn(ctx, 'work')
    const now = Date.now()
    const hasPermit = household.offices?.permits?.includes(user._id) ?? false
    const job = rules.offersAt(now, hasPermit).find(({ id }) => id === jobId)
    if (!job) throw new ConvexError('That one is gone. Look at the board.')
    if ((await residentsOf(ctx, household._id)).length < MAX_PLAYERS)
      throw new ConvexError('Jobs need two of you. Invite someone.')
    const gross = rules.payFor(job, answer)
    const pay = wages(gross, user._id, household)
    const endsAt = now + rules.durationOf(job)
    await patchOffices(ctx, household, without('work'))
    await setShift(ctx, user._id, { name: job.name, pay, gross, endsAt })
    await ctx.scheduler.runAt(endsAt, internal.house.finishShift, {
      userId: user._id,
      householdId: household._id,
      endsAt,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} got a job at the Agentur für Arbeit: ${job.name}.`,
      { kind: 'shift', by: user._id },
    )
    return { liked: gross > job.pay, pay }
  },
})

/** The folder and the numbers, which both players see. Never reads `users`. */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), rules.home),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const household = await ctx.db.get('households', householdId)
    if (!userId || !household?.residents?.includes(userId)) return null
    return household.offices ?? {}
  },
})
