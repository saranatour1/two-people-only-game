import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import { requireHome } from './lib/access'
import { arrivedIn, isHere } from './lib/arrivals'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { FOLK } from './lib/people'
import {
  BELIEVED,
  DOUBTED,
  HUSHED,
  HUSH_MONEY,
  INCORRUPTIBLE,
  OFFENDED,
  SHADY,
  TOLD_ON_NOTE,
  NEXT_CALL_AFTER_MS,
  chanceTheyBelieve,
  keepsQuiet,
  shadyValidator,
} from './lib/witnesses'
import { inWordsOfFlat, knownTo, nameOf, pick, reply } from './people'
import { commit, patchCrook, tellPlayer } from './police'

/** Whether anybody in town would call the police about this player now. */
function wouldTell(
  household: Doc<'households'>,
  userId: Id<'users'>,
  personId: string,
) {
  const toldAt = household.police?.players?.[userId]?.done?.[TOLD_ON_NOTE] ?? 0
  return (
    Object.hasOwn(FOLK, personId) &&
    isHere(arrivedIn(household), 'police') &&
    !keepsQuiet(knownTo(household, userId, personId)) &&
    Date.now() - toldAt >= NEXT_CALL_AFTER_MS
  )
}

/**
 * Somebody in the street has told the police about the caller. The browser says
 * who it was, because only there it is known who stood where and saw it.
 */
export const tellOn = mutation({
  args: { personId: v.string(), kind: shadyValidator },
  returns: v.null(),
  handler: async (ctx, { personId, kind }) => {
    const { user, household, name } = await requireHome(ctx)
    if (!wouldTell(household, user._id, personId)) return null
    const who = { userId: user._id, householdId: household._id }
    const witness = nameOf(household, personId)
    const { offence, diary } = SHADY[kind]
    await patchCrook(ctx, who, ({ done }) => ({
      done: { ...done, [TOLD_ON_NOTE]: Date.now() },
    }))
    await tellPlayer(ctx, who, `${witness} told the police about you.`)
    await logEvent(
      ctx,
      household._id,
      `${witness} told the police about ${name}: ${diary}.`,
      { kind: 'police', by: user._id },
    )
    await commit(ctx, who, offence)
    return null
  },
})

/** Talks to whoever is on the phone, or pays them. Says whether they hang up. */
export const talkOut = mutation({
  args: { personId: v.string(), pay: v.boolean() },
  returns: v.object({ ...reply.fields, hangsUp: v.boolean() }),
  handler: async (ctx, { personId, pay }) => {
    const { user, household, name } = await requireHome(ctx)
    if (!wouldTell(household, user._id, personId))
      throw new ConvexError('They have put the phone away.')
    if (!pay) {
      const hangsUp =
        Math.random() <
        chanceTheyBelieve(knownTo(household, user._id, personId))
      const line = pick(hangsUp ? BELIEVED : DOUBTED)
      return {
        ...inWordsOfFlat(household, line, hangsUp ? 'fine' : 'cross'),
        hangsUp,
      }
    }
    if (INCORRUPTIBLE.includes(personId))
      return { ...inWordsOfFlat(household, OFFENDED, 'cross'), hangsUp: false }
    if (household.wallet < HUSH_MONEY)
      throw new ConvexError(`You are €${HUSH_MONEY - household.wallet} short.`)
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - HUSH_MONEY,
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} gave ${nameOf(household, personId)} €${HUSH_MONEY} for nothing at all. Do not ask.`,
      { kind: 'police', by: user._id, money: -HUSH_MONEY },
    )
    return { ...inWordsOfFlat(household, pick(HUSHED), 'glad'), hangsUp: true }
  },
})
