import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { rememberDeed } from './favourite'
import { requireHome } from '../lib/access'
import { affectionAfter, heldAt } from '../lib/care'
import { findItem } from '../lib/catalog'
import { mutation } from '../lib/functions'
import { logEvent } from '../lib/house'
import { petPlace, requirePet } from '../lib/pet'
import { findPetLook } from '../lib/petLooks'
import { LEFT_OF_PET_FOOD } from '../lib/trash'
import * as rules from '../lib/treats'
import { addTrash } from './trash'
import { patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

async function requireTube(ctx: MutationCtx, itemId: string) {
  const caller = await requireHome(
    ctx,
    'bath',
    'care',
    'favourite',
    'petAt',
    'inventory',
  )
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
  { petName }: Household,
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

const offer = mutation({
  args: {
    itemId: v.string(),
    x: v.number(),
    z: v.number(),
    turn: v.number(),
  },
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
    const held =
      rules.tubeHeldOutAt(care, now) && care.held ? care.held : heldAt(spot)
    await patchHousehold(ctx, household, {
      care: { ...care, tube, held: { ...held, until } },
    })
    return null
  },
})

const withdraw = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'care')
    const { care } = household
    if (care?.tube?.by !== user._id) return null
    await patchHousehold(ctx, household, {
      care: { ...care, tube: undefined, held: undefined },
    })
    return null
  },
})

const finish = mutation({
  args: { itemId: v.string() },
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

export const treatsApi = { offer, withdraw, finish }
