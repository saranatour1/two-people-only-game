import { ConvexError } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

export type PetPlace = NonNullable<Doc<'households'>['petAt']>
type Home = Pick<Doc<'households'>, 'petAt' | 'petName'>

/** Where the pet is. Nothing stored means it never left the flat. */
export function petPlace(household: Pick<Home, 'petAt'>): PetPlace {
  return household.petAt ?? { at: 'flat' }
}

export async function setPetPlace(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  petAt: PetPlace,
): Promise<void> {
  await ctx.db.patch('households', householdId, { petAt })
}

/** For things that need the pet around. A lap counts: laps are in the flat. */
export function requirePet(household: Home): void {
  const { petName } = household
  switch (petPlace(household).at) {
    case 'out':
      throw new ConvexError(`${petName} is out for a walk.`)
    case 'lost':
      throw new ConvexError(`${petName} is gone. Go and look.`)
    case 'grandma':
      throw new ConvexError(`${petName} is with grandma.`)
  }
}

/** The pet stays when someone moves out, even off their lap or their lead. */
export function petPlaceWithout(
  petAt: PetPlace | undefined,
  leaverId: Id<'users'>,
): PetPlace | undefined {
  return petAt && 'userId' in petAt && petAt.userId === leaverId
    ? { at: 'flat' }
    : petAt
}
