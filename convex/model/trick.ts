import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { rememberDeed } from './favourite'
import { requireHome } from '../lib/access'
import { HOLD_MS, affectionAt, heldAt } from '../lib/care'
import { mutation } from '../lib/functions'
import { logEvent } from '../lib/house'
import { petPlace, requirePet } from '../lib/pet'
import { findPetLook } from '../lib/petLooks'
import { tubeHeldOutAt } from '../lib/treats'
import * as rules from '../lib/trick'
import { patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

const seatForLesson = { x: v.number(), z: v.number(), turn: v.number() }
const BROWSER_LATE_MS = 4_000

const trickOf = ({ care }: Household<'care'>) => care?.trick ?? rules.NEW

async function requirePupil(ctx: MutationCtx) {
  const caller = await requireHome(ctx, 'bath', 'care', 'favourite', 'petAt')
  const { user, household } = caller
  requirePet(household)
  if (user.spot?.place !== 'flat')
    throw new ConvexError('You are not in the flat.')
  const { petName, care = {}, favourite } = household
  const now = Date.now()
  if (petPlace(household).at === 'lap')
    throw new ConvexError(`${petName} is too comfortable on that lap.`)
  if ((favourite?.pickingUntil ?? 0) > now)
    throw new ConvexError(`${petName} is making up its mind.`)
  if ((care.crossUntil ?? 0) > now)
    throw new ConvexError(`${petName} wants to be left alone.`)
  const other =
    rules.lessonAt(care.trick, now)?.by ?? rules.showAt(care.trick, now)?.by
  if (tubeHeldOutAt(care, now) || (other && other !== user._id))
    throw new ConvexError(`${petName} is busy.`)
  return { ...caller, now }
}

const teach = mutation({
  args: seatForLesson,
  handler: async (ctx, spot) => {
    const { user, household, now } = await requirePupil(ctx)
    const { petName } = household
    const trick = trickOf(household)
    if (rules.knowsIt(trick))
      throw new ConvexError(`${petName} knows that already.`)
    const goesOn = rules.lessonAt(trick, now) !== null
    if (!goesOn && rules.isTiredOfLearning(trick, now))
      throw new ConvexError(`${petName} has had enough school for now.`)
    const next = rules.withLesson(trick, user._id, now, HOLD_MS)
    const until = now + HOLD_MS
    await patchHousehold(ctx, household, 'care', ({ care = {} }) => ({
      care: { ...care, trick: next, held: { ...heldAt(spot), until } },
    }))
    return null
  },
})

const praise = mutation({
  args: { at: v.number() },
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requirePupil(ctx)
    const { petName, look } = household
    const trick = trickOf(household)
    if (rules.lessonAt(trick, now)?.by !== user._id) return null
    const at = Math.abs(args.at - now) < BROWSER_LATE_MS ? args.at : now
    const said = rules.afterPraise(trick, at, findPetLook(look).species)
    if (!said) return null
    const learned = rules.knowsIt(said.trick)
    await patchHousehold(ctx, household, 'care', ({ care = {} }) => ({
      care: {
        ...care,
        trick: said.trick,
        ...(learned && {
          trick: {
            ...said.trick,
            lesson: undefined,
            show: { by: user._id, at: now, gives: true },
          },
          held: care.held && {
            ...care.held,
            until: now + rules.WHOLE_TRICK_MS,
          },
        }),
      },
    }))
    if (!learned) return null
    await rememberDeed(ctx, household._id, user._id, 'paw')
    await logEvent(
      ctx,
      household._id,
      `${petName} has learned to give paw. ${name} was there when it happened.`,
      { kind: 'care', by: user._id },
    )
    return null
  },
})

const stop = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'care')
    const { care } = household
    if (care?.trick?.lesson?.by !== user._id) return null
    await patchHousehold(ctx, household, {
      care: {
        ...care,
        trick: { ...care.trick, lesson: undefined },
        held: undefined,
      },
    })
    return null
  },
})

const ask = mutation({
  args: seatForLesson,
  handler: async (ctx, spot) => {
    const { user, household, now } = await requirePupil(ctx)
    const { petName, look, care = {} } = household
    const trick = trickOf(household)
    if (!rules.knowsIt(trick))
      throw new ConvexError(`${petName} does not know what you mean.`)
    if (now - (trick.show?.at ?? -Infinity) < rules.ASK_AGAIN_MS)
      throw new ConvexError(`${petName} has just been asked.`)
    const chance = rules.chanceItGivesPaw(trick, {
      userId: user._id,
      species: findPetLook(look).species,
      affection: affectionAt(care.affection, now),
    })
    const gives = Math.random() < chance
    await patchHousehold(ctx, household, {
      care: {
        ...care,
        trick: { ...trick, show: { by: user._id, at: now, gives } },
        held: { ...heldAt(spot), until: now + rules.WHOLE_TRICK_MS },
      },
    })
    if (gives) await rememberDeed(ctx, household._id, user._id, 'paw')
    return gives
  },
})

export const trickApi = { teach, praise, stop, ask }
