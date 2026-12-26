import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type Vote = 1 | -1 | 0
type Voter = Pick<Doc<'votes'>, 'userId' | 'townspersonId'>

const rowOf = (ctx: QueryCtx, postId: Id<'posts'>, voter: Voter) =>
  ctx.db
    .query('votes')
    .withIndex('by_postId_and_userId_and_townspersonId', (q) =>
      q
        .eq('postId', postId)
        .eq('userId', voter.userId)
        .eq('townspersonId', voter.townspersonId),
    )
    .unique()

const valueOf = ({ isUp }: Pick<Doc<'votes'>, 'isUp'>) => (isUp ? 1 : -1)

export async function voteBy(
  ctx: QueryCtx,
  postId: Id<'posts'>,
  voter: Voter,
): Promise<Vote> {
  const row = await rowOf(ctx, postId, voter)
  return row ? valueOf(row) : 0
}

export async function setVote(
  ctx: MutationCtx,
  { _id: postId, score }: Pick<Doc<'posts'>, '_id'> & { score: number },
  voter: Voter,
  value: Vote,
): Promise<void> {
  const row = await rowOf(ctx, postId, voter)
  const before = row ? valueOf(row) : 0
  if (value === before) return
  const isUp = value === 1
  if (!row) await ctx.db.insert('votes', { postId, ...voter, isUp })
  else if (value === 0) await ctx.db.delete('votes', row._id)
  else await ctx.db.patch('votes', row._id, { isUp })
  await ctx.db.patch('posts', postId, { score: score + value - before })
}
