import { ConvexError } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { washAt } from './bath.ts'
import { patchHousehold } from './household.ts'
import type { Household } from './household'
import type { PetPlace } from './things'

export type { PetPlace }
type Home = Pick<Household<'bath' | 'petAt'>, 'petAt' | 'petName' | 'bath'>

export function petPlace(household: Pick<Home, 'petAt'>): PetPlace {
  return household.petAt ?? { at: 'flat' }
}

export const washOf = (
  { petAt, bath }: Pick<Home, 'petAt' | 'bath'>,
  now: number,
) => (petPlace({ petAt }).at === 'flat' ? washAt(bath, now) : null)

export async function setPetPlace(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  petAt: PetPlace,
): Promise<void> {
  await patchHousehold(ctx, { _id: householdId }, { petAt })
}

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

export function petPlaceWithout(
  petAt: PetPlace | undefined,
  leaverId: Id<'users'>,
): PetPlace | undefined {
  return petAt && 'userId' in petAt && petAt.userId === leaverId
    ? { at: 'flat' }
    : petAt
}
