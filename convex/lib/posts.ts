import { ShardedCounter } from '@convex-dev/sharded-counter'
import { components } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { findTownsperson } from './townspeople'

type Row = Doc<'posts'>
export type Written = Omit<Row, 'name'> & { name: string }

const COUNTED_IN = 2
const MAX_COMMENTS = 200

export const commentCount = new ShardedCounter<Id<'posts'>>(
  components.shardedCounter,
  { defaultShards: COUNTED_IN },
)

export const nameOf = (townspersonId: string): string =>
  findTownsperson(townspersonId)?.name ?? 'Someone'

export const written = (row: Row): Written => ({
  ...row,
  name: row.townspersonId ? nameOf(row.townspersonId) : row.name!,
})

export async function writtenAt(
  ctx: QueryCtx,
  id: Id<'posts'>,
): Promise<Written | null> {
  const row = await ctx.db.get('posts', id)
  return row && written(row)
}

export async function commentsOn(
  ctx: QueryCtx,
  postId: Id<'posts'>,
): Promise<Array<Written>> {
  const rows = await ctx.db
    .query('posts')
    .withIndex('by_postId_and_hidden', (q) =>
      q.eq('postId', postId).eq('hidden', false),
    )
    .order('desc')
    .take(MAX_COMMENTS)
  return rows.map(written).reverse()
}

export const countComments = (
  ctx: QueryCtx,
  { _id }: Written,
): Promise<number> => commentCount.count(ctx, _id)
