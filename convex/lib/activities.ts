import type { Doc } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import type { Resident } from './features'

type Kind = Doc<'activities'>['kind']
export type Activity<K extends Kind> = Extract<Doc<'activities'>, { kind: K }>

export const activityOf = async <K extends Kind>(
  ctx: QueryCtx,
  kind: K,
  { userId, householdId }: Resident,
) =>
  (await ctx.db
    .query('activities')
    .withIndex('by_householdId_and_kind_and_userId', (q) =>
      q.eq('householdId', householdId).eq('kind', kind).eq('userId', userId),
    )
    .unique()) as Activity<K> | null
