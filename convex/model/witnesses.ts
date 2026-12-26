import { ConvexError, v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import { requireHome } from '../lib/access'
import { hasArrived } from '../lib/arrivals'
import { mutation } from '../lib/functions'
import { logEvent } from '../lib/house'
import { FOLK } from '../lib/people'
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
} from '../lib/witnesses'
import { inWordsOfFlat, knownTo, nameOf } from './people'
import { commit, patchCrook, tellPlayer } from './police'
import { patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'
import { requireMoney } from '../lib/money'
import { pick } from '../lib/random'

function wouldTell(
  household: Household<'favourite' | 'people' | 'players' | 'police'>,
  userId: Id<'users'>,
  personId: string,
) {
  const toldAt = household.police?.players?.[userId]?.done?.[TOLD_ON_NOTE] ?? 0
  return (
    Object.hasOwn(FOLK, personId) &&
    hasArrived(household, 'police') &&
    !keepsQuiet(knownTo(household, userId, personId)) &&
    Date.now() - toldAt >= NEXT_CALL_AFTER_MS
  )
}

const tellOn = mutation({
  args: { personId: v.string(), kind: shadyValidator },
  handler: async (ctx, { personId, kind }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'police',
      'favourite',
      'people',
    )
    if (!wouldTell(household, user._id, personId)) return null
    const who = { userId: user._id, householdId: household._id }
    const witness = nameOf(household, personId)
    const { offence, diary } = SHADY[kind]
    await patchCrook(ctx, who.householdId, who.userId, ({ done }) => ({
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

const talkOut = mutation({
  args: { personId: v.string(), pay: v.boolean() },
  handler: async (ctx, { personId, pay }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'police',
      'favourite',
      'people',
    )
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
    requireMoney(household, HUSH_MONEY)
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

export const witnessesApi = { tellOn, talkOut }
