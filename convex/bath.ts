import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { scratched } from './death'
import { rememberDeed } from './favourite'
import { requireHome } from './lib/access'
import * as rules from './lib/bath'
import {
  affectionAfter,
  placeValidator,
  rollLovedAndHatedPlace,
} from './lib/care'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { petPlace, requirePet, washOf } from './lib/pet'
import { findPetLook } from './lib/petLooks'
import { jobDone } from './settle'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

type Home = Doc<'households'>

const patchBath = (
  ctx: MutationCtx,
  home: Pick<Home, '_id'>,
  change: (bath: rules.Bath) => Partial<rules.Bath>,
) =>
  patchHousehold(ctx, home, ({ bath = {} }) => ({
    bath: { ...bath, ...change(bath) },
  }))

const change = (ctx: MutationCtx, home: Pick<Home, '_id'>, affection: number) =>
  patchHousehold(ctx, home, ({ care = {} }) => ({
    care: {
      ...care,
      affection: affectionAfter(care.affection, affection, Date.now()),
    },
  }))

const speciesOf = ({ look }: Home) => findPetLook(look).species

/** The wash that is going on, for whoever wants to do something about it. */
function requireWash(household: Home): rules.Wash {
  const wash = washOf(household, Date.now())
  if (!wash) throw new ConvexError(`${household.petName} is not in the bath.`)
  return wash
}

/**
 * The claws come out. Nobody finishes a bath from the hospital, and grandma
 * dries whatever is left of it.
 */
async function scratch(
  ctx: MutationCtx,
  household: Home,
  user: Doc<'users'>,
): Promise<'hurt' | 'down'> {
  const now = Date.now()
  const who = { userId: user._id, householdId: household._id }
  await patchBath(ctx, household, () => ({
    scratch: { who: user._id, at: now },
  }))
  const end = await scratched(ctx, who, rules.claws(speciesOf(household)))
  if (end === 'down')
    await patchBath(ctx, household, () => ({
      now: undefined,
      panic: undefined,
      damp: undefined,
    }))
  else {
    await addTrash(ctx, household._id, 'plaster')
    await logEvent(
      ctx,
      household._id,
      `${household.petName} did not want a bath, and ${user.name ?? 'someone'} has the scratches to prove it.`,
      { kind: 'scratch', by: user._id },
    )
  }
  return end
}

/** Everything the browser may know. Never reads `users`, like players.current. */
export const view = homeView({
  returns: v.object({
    now: v.optional(rules.home.fields.now),
    panic: v.optional(rules.home.fields.panic),
    hands: v.optional(rules.home.fields.hands),
    damp: v.optional(rules.home.fields.damp),
    scratch: v.optional(rules.home.fields.scratch),
    /** Whether you have run into it in this panic. */
    bumped: v.boolean(),
  }),
  of: (home, userId) => {
    const { now, panic, hands, damp, scratch, bumped } = home.bath ?? {}
    return {
      now,
      panic,
      hands,
      damp,
      scratch,
      bumped: bumped?.includes(userId) ?? false,
    }
  },
})
export const current = homeQuery(view)

/** Puts the pet in the bathtub. */
export const start = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const now = Date.now()
    const { petName } = household
    // Both of you at once, or it is in there already.
    if (washOf(household, now)) return null
    requirePet(household)
    if (petPlace(household).at === 'lap')
      throw new ConvexError(`${petName} is on a lap. Good luck.`)
    if ((household.care?.held?.until ?? 0) > now)
      throw new ConvexError(`Somebody is stroking ${petName}.`)
    if ((household.care?.crossUntil ?? 0) > now)
      throw new ConvexError(`${petName} wants to be left alone.`)
    await patchBath(ctx, household, ({ damp, minds }) => ({
      minds: minds ?? rules.rollFearOfWater(speciesOf(household), Math.random),
      now: {
        by: user._id,
        since: now,
        until: now + rules.ABANDONED_AFTER_MS,
        wet: Math.round(rules.dampAt(damp, now)),
        foam: 0,
        fear: { level: 0, at: now },
        soaped: false,
        out: false,
        escapes: 0,
      },
      panic: undefined,
      damp: undefined,
      hands: undefined,
      bumped: undefined,
    }))
    return null
  },
})

const outcome = v.union(
  v.literal('goes on'),
  v.literal('panics'),
  v.literal('scratched'),
  v.literal('down'),
  v.literal('done'),
)

/** One move of a hand with something in it. Null when it came too soon. */
export const wash = mutation({
  args: { tool: rules.toolValidator, place: placeValidator },
  returns: v.union(v.null(), outcome),
  handler: async (ctx, { tool, place }) => {
    const { user, household, name } = await requireHome(ctx)
    const { petName, bath, care } = household
    const species = speciesOf(household)
    const now = Date.now()
    const before = requireWash(household)
    if (before.out) throw new ConvexError(`${petName} is not in the bath.`)
    if (now - (bath?.hands?.[user._id]?.at ?? 0) < rules.WASH_EVERY_MS)
      return null
    const minds = bath?.minds ?? rules.rollFearOfWater(species, Math.random)
    // A bath teaches you as much about it as stroking does.
    const touch = care?.touch ?? rollLovedAndHatedPlace(Math.random)
    const fear = rules.fearAfterMove(
      before.fear,
      { tool, place, minds, touch },
      now,
      Math.random,
    )
    const after = { ...rules.coatAfterMove(before, tool), fear }
    const hands = { ...bath?.hands, [user._id]: { tool, place, at: now } }
    if (!care?.touch)
      await patchHousehold(ctx, household, { care: { ...care, touch } })

    if (fear.level >= rules.FLEES_AT_FEAR) {
      await patchBath(ctx, household, () => ({
        hands,
        bumped: undefined,
        panic: { at: now, seed: Math.floor(Math.random() * 1e9) },
        now: {
          ...after,
          out: true,
          escapes: before.escapes + 1,
          fear: {
            level: rules.FEAR_AFTER_RACING,
            at: now + rules.RACES_FOR_MS,
          },
          until: now + rules.RACES_FOR_MS + rules.ABANDONED_AFTER_MS,
        },
      }))
      await change(ctx, household, rules.AFFECTION_FOR_ESCAPE)
      await rememberDeed(ctx, household._id, user._id, 'bathed')
      if (!rules.scratchesLeaving(species, Math.random)) return 'panics'
      const end = await scratch(ctx, household, user)
      return end === 'down' ? 'down' : 'scratched'
    }
    if (rules.isDone(after)) {
      const again = rules.isClean(bath?.cleanAt, now)
      await patchBath(ctx, household, () => ({
        hands,
        now: undefined,
        panic: undefined,
        cleanAt: now,
      }))
      await change(ctx, household, again ? 1 : rules.CLEAN_JOY)
      await addTrash(ctx, household._id, 'shampoo')
      await jobDone(ctx, household._id, user._id, 'bath')
      await rememberDeed(ctx, household._id, user._id, 'bathed')
      await logEvent(
        ctx,
        household._id,
        after.escapes > 0
          ? `${name} bathed ${petName}. It took ${after.escapes + 1} tries and most of the towels.`
          : `${name} bathed ${petName}, who smells like a hotel now.`,
        { kind: 'bath', by: user._id },
      )
      return 'done'
    }
    await patchBath(ctx, household, () => ({
      hands,
      now: { ...after, until: now + rules.ABANDONED_AFTER_MS },
    }))
    return 'goes on'
  },
})

/** Somebody was in its way. Their own browser says so, because it draws it. */
export const bump = mutation({
  args: {},
  returns: v.union(v.null(), v.literal('hurt'), v.literal('down')),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { bath } = household
    const now = Date.now()
    if (petPlace(household).at !== 'flat' || !rules.isRacing(bath, now))
      return null
    if (user.spot?.place !== 'flat' || bath?.bumped?.includes(user._id))
      return null
    await patchBath(ctx, household, ({ bumped }) => ({
      bumped: [...(bumped ?? []), user._id],
    }))
    return await scratch(ctx, household, user)
  },
})

/** Takes it back to the bathtub, claws or no claws. */
export const fetch = mutation({
  args: {},
  returns: v.union(v.literal('back'), v.literal('hurt'), v.literal('down')),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { petName, bath } = household
    const now = Date.now()
    const before = requireWash(household)
    if (!before.out) return 'back'
    if (rules.isRacing(bath, now))
      throw new ConvexError(`Nobody catches ${petName} now.`)
    const fear = rules.fearAt(before.fear, now)
    const hurts = rules.scratchesGrabbed(
      speciesOf(household),
      fear,
      Math.random,
    )
    // It calms down a little from having done that, but it stays where it is.
    const level = hurts ? fear / 2 : Math.min(fear, rules.FEAR_BACK_IN_BATH)
    await patchBath(ctx, household, () => ({
      now: {
        ...before,
        out: hurts,
        fear: { level, at: now },
        until: now + rules.ABANDONED_AFTER_MS,
      },
      ...(!hurts && { panic: undefined }),
    }))
    return hurts ? await scratch(ctx, household, user) : 'back'
  },
})

/** Gives up on it. It dries by itself, all over the furniture. */
export const stop = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    const wash = washOf(household, now)
    if (!wash) return null
    await patchBath(ctx, household, () => ({
      now: undefined,
      panic: undefined,
      damp: { level: wash.wet, at: now },
    }))
    if (wash.wet > 0)
      await logEvent(
        ctx,
        household._id,
        `${name} let ${household.petName} out of the bath, wet. The sofa has it now.`,
        { kind: 'bath', by: user._id },
      )
    return null
  },
})
