import { TableAggregate } from '@convex-dev/aggregate'
import { ShardedCounter } from '@convex-dev/sharded-counter'
import { v } from 'convex/values'
import { components } from './_generated/api'
import type { DataModel, Doc } from './_generated/dataModel'
import { query } from './_generated/server'
import { requireResident } from './lib/access'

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

/**
 * For every write to the ranking. Homes share its rows, so they would run into
 * each other. A worker in the component writes them one after the other instead,
 * a moment later. Once one write is queued, all have to be, and every read has to
 * be `stale`, or the component throws.
 */
export const RANKING_WRITE_QUEUE = { async: true }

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
    const { household } = await requireResident(ctx)
    const namespace = household.species
    const [boxesChosen, mealsRefused, above, houses] = await Promise.all([
      worldTotals.count(ctx, 'boxesChosen'),
      worldTotals.count(ctx, 'mealsRefused'),
      // Houses that wasted strictly more, so equal houses share a rank.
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
