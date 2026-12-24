import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { rememberDeed } from './favourite'
import { requireHousehold } from './lib/access'
import { learn } from './lib/cookbook'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { needsWashing } from './lib/kitchen'
import { petPlace, washOf } from './lib/pet'
import { usersIn } from './lib/residents'
import * as rules from './lib/settle'
import { homeQuery, homeView } from './lib/homeView'

/**
 * Somebody has done a job. Call it where the job ends, whoever had to do it. The
 * pet does not count what they did `asleep`.
 */
export async function jobDone(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  job: rules.Job,
  how?: 'asleep',
): Promise<void> {
  // Food and a bath it remembers by themselves.
  if (job !== 'feed' && job !== 'bath' && !how)
    await rememberDeed(ctx, householdId, userId, 'chore')
  if ((job === 'trash' || job === 'bath') && !how)
    await learn(ctx, { householdId, userId }, job)
  const home = await ctx.db.get('households', householdId)
  const settle = home && rules.withoutJob(home.settle, job)
  if (!settle) return
  await patchHousehold(ctx, home, { settle })
  const debt = home.settle?.owes?.find((one) => one.job === job)
  if (!debt) return
  if (debt.who === userId) {
    if (!how) await learn(ctx, { householdId, userId }, 'chore')
    return
  }
  const [loser, user] = await Promise.all([
    ctx.db.get('users', debt.who),
    ctx.db.get('users', userId),
  ])
  if (loser?.householdId !== householdId) return
  await logEvent(
    ctx,
    householdId,
    `${loser.name ?? 'Someone'} had to ${rules.dutyText(job, home.petName)}. ${user?.name ?? 'Someone'} did it.`,
    { kind: 'settle', by: userId },
  )
}

/** The caller, and the one they share the jobs with. */
async function requireBoth(ctx: MutationCtx) {
  const caller = await requireHousehold(ctx)
  const residents = await usersIn(ctx, caller.household._id)
  const partner = residents.find(({ _id }) => _id !== caller.user._id)
  if (!partner) throw new ConvexError('You live alone. Guess who has to do it.')
  const { settle = {} } = caller.household
  return {
    ...caller,
    partner,
    settle,
    ...rules.onlyResidents(
      settle,
      residents.map(({ _id }) => _id),
    ),
  }
}

/** Asks the other one to settle a job. It waits for them if they are away. */
export const start = mutation({
  args: { job: rules.jobValidator, way: rules.wayValidator },
  returns: v.null(),
  handler: async (ctx, { job, way }) => {
    const { user, household, partner, round, owes, settle } =
      await requireBoth(ctx)
    const theirName = partner.name ?? 'Your partner'
    if (round && round.by !== user._id)
      throw new ConvexError(`${theirName} has asked you first.`)
    const debt = owes.find((one) => one.job === job)
    if (debt)
      throw new ConvexError(
        debt.who === user._id
          ? 'You have lost that one already.'
          : `${theirName} has lost that one already.`,
      )
    const now = Date.now()
    const { kitchen, trash } = household
    const open = rules.canBeSettled(job, {
      hasPet:
        ['flat', 'lap'].includes(petPlace(household).at) &&
        !washOf(household, now),
      cooked: Boolean(kitchen?.meal || kitchen?.pan?.hotAt),
      dirty: needsWashing(kitchen),
      trash: trash?.pile?.length ?? 0,
    })
    if (!open) throw new ConvexError('Nobody has to do that right now.')
    await patchHousehold(ctx, household, {
      settle: {
        ...settle,
        owes,
        round: {
          id: crypto.randomUUID(),
          job,
          way,
          by: user._id,
          at: now,
          picks: {},
        },
      },
    })
    return null
  },
})

/** Your half of a round. The last one to pick ends it. */
export const pick = mutation({
  args: { roundId: v.string(), pick: v.string() },
  returns: v.null(),
  handler: async (ctx, { roundId, pick }) => {
    const { user, household, name, partner, round, owes, settle } =
      await requireBoth(ctx)
    if (round?.id !== roundId) throw new ConvexError('That round is over.')
    // Nobody changes their mind.
    if (round.picks[user._id]) return null
    if (!rules.choicesFor(round, user._id).includes(pick))
      throw new ConvexError('That is not how this works.')
    const picked = {
      ...round,
      picks: {
        ...round.picks,
        [user._id]: rules.pickToStore(pick, Math.random),
      },
    }
    const other = round.by === user._id ? partner._id : user._id
    const end = rules.outcomeOfRound(picked, other, Math.random)
    if (!end) {
      await patchHousehold(ctx, household, {
        settle: { ...settle, round: picked },
      })
      return null
    }
    const now = Date.now()
    const { job, way } = round
    const { again: _, ...played } = picked
    const { loser } = end
    await patchHousehold(ctx, household, {
      settle: {
        last: { ...played, ...end, at: now },
        owes: loser ? [...owes, { job, way, who: loser, at: now }] : owes,
        // A tie settles nothing, so it goes on right away.
        round: loser
          ? undefined
          : {
              ...played,
              id: crypto.randomUUID(),
              at: now,
              picks: {},
              again: true,
            },
      },
    })
    if (loser) {
      const theirName = loser === user._id ? name : (partner.name ?? 'Someone')
      await logEvent(
        ctx,
        household._id,
        `${theirName} ${rules.HOW_IT_WAS_LOST[way]} and has to ${rules.dutyText(job, household.petName)}.`,
        { kind: 'settle', by: loser },
      )
    }
    return null
  },
})

/** Either of them would rather talk about it. */
export const callOff = mutation({
  args: { roundId: v.string() },
  returns: v.null(),
  handler: async (ctx, { roundId }) => {
    const { household } = await requireHousehold(ctx)
    const { settle } = household
    if (settle?.round?.id === roundId)
      await patchHousehold(ctx, household, {
        settle: { ...settle, round: undefined },
      })
    return null
  },
})

/**
 * What is being settled, and who has lost what. Never reads `users`. Of a round
 * that goes on you only hear that they have picked, and not what.
 */
export const view = homeView({
  returns: v.object({
    round: v.union(
      v.null(),
      v.object({
        id: v.string(),
        job: rules.jobValidator,
        way: rules.wayValidator,
        by: v.id('users'),
        again: v.boolean(),
        picked: v.boolean(),
        theyPicked: v.boolean(),
      }),
    ),
    last: v.union(v.null(), rules.resultValidator),
    owes: v.array(rules.debtValidator),
  }),
  of: (home, userId) => {
    const { round, last, owes } = rules.onlyResidents(
      home.settle ?? {},
      home.residents,
    )
    return {
      round: round && rules.roundAsSeenBy(round, userId),
      last,
      owes,
    }
  },
})
export const current = homeQuery(view)
