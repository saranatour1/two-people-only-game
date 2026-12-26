import { TableAggregate } from '@convex-dev/aggregate'
import { ShardedCounter } from '@convex-dev/sharded-counter'
import { components } from '../_generated/api'
import type { DataModel } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { requireResident } from '../lib/access'
import { query } from '../lib/functions'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

export const wastedRanking = new TableAggregate<{
  Namespace: Household['species']
  Key: number
  DataModel: DataModel
  TableName: 'households'
}>(components.aggregate, {
  name: 'wastedBySpecies',
  namespace: (doc) => doc.species,
  sortKey: (doc) => doc.wasted,
})

export const RANKING_WRITE_QUEUE = { async: true }

export const worldTotals = new ShardedCounter<'boxesChosen' | 'mealsRefused'>(
  components.shardedCounter,
)

export async function waste(
  ctx: MutationCtx,
  { _id }: Pick<Household, '_id'>,
  price: number,
): Promise<void> {
  const before = (await getHousehold(ctx, _id))!
  const after = { ...before, wasted: before.wasted + price }
  await patchHousehold(ctx, before, { wasted: after.wasted })
  await wastedRanking.replaceOrInsert(ctx, before, after, RANKING_WRITE_QUEUE)
}

const world = query({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireResident(ctx)
    const namespace = household.species
    const [boxesChosen, mealsRefused, above, houses] = await Promise.all([
      worldTotals.count(ctx, 'boxesChosen'),
      worldTotals.count(ctx, 'mealsRefused'),
      wastedRanking.count(ctx, {
        namespace,
        bounds: { lower: { key: household.wasted, inclusive: false } },
        stale: true,
      }),
      wastedRanking.count(ctx, { namespace, stale: true }),
    ])
    return { boxesChosen, mealsRefused, rank: above + 1, houses }
  },
})

export const statsApi = { world }
