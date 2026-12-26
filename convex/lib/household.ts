import type { Doc, Id } from '../_generated/dataModel'
import { FLATS_PER_BUILDING } from './catalog.ts'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type Household = Doc<'households'>
type HouseholdId = Id<'households'>
type HouseholdPatch = Partial<Omit<Household, '_id' | '_creationTime'>>

export const getHousehold = async (
  ctx: QueryCtx,
  householdId: HouseholdId,
): Promise<Household | null> => await ctx.db.get('households', householdId)

export async function householdsIn(
  ctx: QueryCtx,
  building: number,
): Promise<Array<Household>> {
  const flats = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)
  const households = await Promise.all(
    flats.map(({ _id }) => getHousehold(ctx, _id)),
  )
  return households.filter((household) => household !== null)
}

export async function neighbourAt(
  ctx: QueryCtx,
  { building, flat: own }: Pick<Household, 'building' | 'flat'>,
  flat: number,
): Promise<Household | null> {
  if (building === undefined || flat === own) return null
  const found = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) =>
      q.eq('building', building).eq('flat', flat),
    )
    .first()
  return found && (await getHousehold(ctx, found._id))
}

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
