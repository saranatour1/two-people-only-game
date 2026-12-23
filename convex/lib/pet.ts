import { ConvexError } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { washAt } from './bath.ts'

export type PetPlace = NonNullable<Doc<'households'>['petAt']>
type Home = Pick<Doc<'households'>, 'petAt' | 'petName' | 'bath'>

/** Where the pet is. Nothing stored means it never left the flat. */
export function petPlace(household: Pick<Home, 'petAt'>): PetPlace {
  return household.petAt ?? { at: 'flat' }
}

/** The wash that is going on. There is none without the pet. */
export const washOf = (
  { petAt, bath }: Pick<Home, 'petAt' | 'bath'>,
  now: number,
) => (petPlace({ petAt }).at === 'flat' ? washAt(bath, now) : null)

export async function setPetPlace(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  petAt: PetPlace,
): Promise<void> {
  await ctx.db.patch('households', householdId, { petAt })
}

/**
 * For things that need the pet around, and with nothing else to do. A lap
 * counts: laps are in the flat.
 */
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
  if (washOf(household, Date.now()))
    throw new ConvexError(`${petName} is having a bath.`)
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
