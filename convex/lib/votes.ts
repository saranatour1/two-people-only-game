import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type Vote = 1 | -1 | 0
type Voter = Pick<Doc<'votes'>, 'userId' | 'townspersonId'>
type OldVote = Extract<Doc<'posts'>, { type: 'vote' }>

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

const oldRowOf = async (
  ctx: QueryCtx,
  postId: Id<'posts'>,
  { userId, townspersonId }: Voter,
) =>
  (await ctx.db
    .query('posts')
    .withIndex('by_votedOn_and_author', (q) =>
      q
        .eq('votedOn', postId)
        .eq(
          'author',
          userId
            ? { kind: 'player', id: userId }
            : { kind: 'townsperson', id: townspersonId! },
        ),
    )
    .unique()) as OldVote | null

const valueOf = ({ isUp }: Pick<Doc<'votes'>, 'isUp'>) => (isUp ? 1 : -1)

export async function voteBy(
  ctx: QueryCtx,
  postId: Id<'posts'>,
  voter: Voter,
): Promise<Vote> {
  const row = await rowOf(ctx, postId, voter)
  if (row) return valueOf(row)
  return (await oldRowOf(ctx, postId, voter))?.value ?? 0
}

export async function moveVote(
  ctx: MutationCtx,
  { _id, votedOn: postId, author, value }: OldVote,
): Promise<void> {
  const voter: Voter =
    author.kind === 'player'
      ? { userId: author.id }
      : { townspersonId: author.id }
  const isThere = await ctx.db.get('posts', postId)
  if (isThere && !(await rowOf(ctx, postId, voter)))
    await ctx.db.insert('votes', { postId, ...voter, isUp: value === 1 })
  await ctx.db.delete('posts', _id)
}

export async function setVote(
  ctx: MutationCtx,
  { _id: postId, score }: Pick<Doc<'posts'>, '_id'> & { score: number },
  voter: Voter,
  value: Vote,
): Promise<void> {
  const old = await oldRowOf(ctx, postId, voter)
  if (old) await moveVote(ctx, old)
  const row = await rowOf(ctx, postId, voter)
  const before = row ? valueOf(row) : 0
  if (value === before) return
  const isUp = value === 1
  if (!row) await ctx.db.insert('votes', { postId, ...voter, isUp })
  else if (value === 0) await ctx.db.delete('votes', row._id)
  else await ctx.db.patch('votes', row._id, { isUp })
  await ctx.db.patch('posts', postId, { score: score + value - before })
}
