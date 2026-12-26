import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type Household = Doc<'households'>
type HouseholdId = Id<'households'>
type HouseholdPatch = Partial<Omit<Household, '_id' | '_creationTime'>>

export const getHousehold = async (
  ctx: QueryCtx,
  householdId: HouseholdId,
): Promise<Household | null> => await ctx.db.get('households', householdId)

export async function patchHousehold(
  ctx: MutationCtx,
  { _id }: Pick<Household, '_id'>,
  change: HouseholdPatch | ((household: Household) => HouseholdPatch),
): Promise<void> {
  const patch =
    typeof change === 'function'
      ? change((await getHousehold(ctx, _id))!)
      : change
  await ctx.db.patch('households', _id, patch)
}
