import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { rememberDeed } from './favourite'
import { requireHome } from './lib/access'
import { affectionAfter, heldAt } from './lib/care'
import { findItem } from './lib/catalog'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { petPlace, requirePet } from './lib/pet'
import { findPetLook } from './lib/petLooks'
import { LEFT_OF_PET_FOOD } from './lib/trash'
import * as rules from './lib/treats'
import { addTrash } from './trash'

/** You, a tube of yours, and a pet that could have it. */
async function requireTube(ctx: MutationCtx, itemId: string) {
  const caller = await requireHome(ctx)
  const { user, household } = caller
  requirePet(household)
  if (user.spot?.place !== 'flat')
    throw new ConvexError('You are not in the flat.')
  if (findItem(itemId)?.kind !== 'treat' || !household.inventory[itemId])
    throw new ConvexError('That is gone already.')
  return caller
}

const says = (
  why: NonNullable<ReturnType<typeof rules.whyItRefuses>>,
  { petName }: Doc<'households'>,
) => {
  switch (why) {
    case 'cross':
      return `${petName} wants to be left alone.`
    case 'again':
      return `${petName} has just had one. Save it for later.`
    case 'busy':
      return `${petName} is busy with the other tube.`
  }
}

/**
 * Holds a tube out. The pet comes to it, and stays for as long as the browser
 * says so again every few seconds.
 */
export const offer = mutation({
  args: {
    itemId: v.string(),
    /** Where it sits for that. */
    x: v.number(),
    z: v.number(),
    turn: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { itemId, ...spot }) => {
    const { user, household } = await requireTube(ctx, itemId)
    const { care = {}, favourite, petName } = household
    const now = Date.now()
    if (petPlace(household).at === 'lap')
      throw new ConvexError(`${petName} is too comfortable on that lap.`)
    if ((favourite?.pickingUntil ?? 0) > now)
      throw new ConvexError(`${petName} is making up its mind.`)
    const why = rules.whyItRefuses(care, user._id, now)
    if (why) throw new ConvexError(says(why, household))
    const tube = rules.withTubeHeldOut(care, user._id, now)
    const { until } = tube
    // It leaves any other hand for this.
    const held =
      rules.tubeHeldOutAt(care, now) && care.held ? care.held : heldAt(spot)
    await patchHousehold(ctx, household, {
      care: { ...care, tube, held: { ...held, until } },
    })
    return null
  },
})

/** Takes it away again, with what is left in it. */
export const withdraw = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { care } = household
    if (care?.tube?.by !== user._id) return null
    await patchHousehold(ctx, household, {
      care: { ...care, tube: undefined, held: undefined },
    })
    return null
  },
})

/** It has licked the tube empty. */
export const finish = mutation({
  args: { itemId: v.string() },
  returns: v.null(),
  handler: async (ctx, { itemId }) => {
    const { user, household, name } = await requireTube(ctx, itemId)
    const { care = {}, inventory, petName, look } = household
    const { species } = findPetLook(look)
    const now = Date.now()
    if (!rules.canHaveEmptiedTube(care, user._id, species, now))
      throw new ConvexError(`${petName} has not finished it.`)
    await patchHousehold(ctx, household, {
      inventory: { ...inventory, [itemId]: inventory[itemId] - 1 },
      care: {
        ...care,
        tube: undefined,
        // It stays a moment, in case there is more.
        held: care.held && {
          ...care.held,
          until: now + rules.HOPES_FOR_MORE_MS,
        },
        treatedAt: now,
        affection: affectionAfter(
          care.affection,
          rules.AFFECTION_FROM_TREAT,
          now,
        ),
      },
    })
    const packaging = LEFT_OF_PET_FOOD[itemId]
    if (packaging) await addTrash(ctx, household._id, packaging)
    await rememberDeed(ctx, household._id, user._id, 'licked')
    await logEvent(
      ctx,
      household._id,
      species === 'dog'
        ? `${petName} emptied a cream tube out of ${name}'s hand. It took three licks.`
        : `${petName} licked a cream tube empty and looked at ${name} as if that meant something.`,
      { kind: 'care', by: user._id },
    )
    return null
  },
})
