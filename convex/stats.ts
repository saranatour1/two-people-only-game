import { TableAggregate } from '@convex-dev/aggregate'
import { ShardedCounter } from '@convex-dev/sharded-counter'
import { v } from 'convex/values'
import { components } from './_generated/api'
import type { DataModel, Doc } from './_generated/dataModel'
import { query } from './_generated/server'
import { requireHousehold } from './lib/access'

/** Every house, ranked by money wasted. One separate ranking per species. */
export const wastedRanking = new TableAggregate<{
  Namespace: Doc<'households'>['species']
  Key: number
  DataModel: DataModel
  TableName: 'households'
}>(components.aggregate, {
  name: 'wastedBySpecies',
  namespace: (doc) => doc.species,
  sortKey: (doc) => doc.wasted,
})

/** Worldwide totals. Every house writes to these, so they are sharded. */
export const worldTotals = new ShardedCounter<'boxesChosen' | 'mealsRefused'>(
  components.shardedCounter,
)

export const world = query({
  args: {},
  returns: v.object({
    boxesChosen: v.number(),
    mealsRefused: v.number(),
    rank: v.number(),
    houses: v.number(),
  }),
  handler: async (ctx) => {
    const { household } = await requireHousehold(ctx)
    const namespace = household.species
    const [boxesChosen, mealsRefused, above, houses] = await Promise.all([
      worldTotals.count(ctx, 'boxesChosen'),
      worldTotals.count(ctx, 'mealsRefused'),
      // Houses that wasted strictly more, so equal houses share a rank.
      wastedRanking.count(ctx, {
        namespace,
        bounds: { lower: { key: household.wasted, inclusive: false } },
      }),
      wastedRanking.count(ctx, { namespace }),
    ])
    return { boxesChosen, mealsRefused, rank: above + 1, houses }
  },
})
