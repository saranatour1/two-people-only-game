import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { arrivedIn, freshIn, partsTellingArrivals } from './arrivals'
import { getParts } from './household'
import type { WholeHousehold } from './household'

export async function arrivalsIn(ctx: QueryCtx, householdId: Id<'households'>) {
  const { favourite } = await getParts(ctx, householdId, 'favourite')
  const home = (await getParts(
    ctx,
    householdId,
    'favourite',
    ...partsTellingArrivals({ favourite }),
  )) as WholeHousehold
  return { arrived: arrivedIn(home), fresh: freshIn(home) }
}
