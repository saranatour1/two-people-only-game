import { ShardedCounter } from '@convex-dev/sharded-counter'
import { components } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { findTownsperson } from './townspeople'
import { moveVote } from './votes'

type Row = Doc<'posts'>
type OldRow = Extract<Row, { type: 'post' | 'comment' }>
type NewRow = Exclude<Row, { type: unknown }>
type OldReport = Extract<Doc<'reports'>, { by: unknown }>
type NewReport = Exclude<Doc<'reports'>, { by: unknown }>
export type Written = Omit<NewRow, 'name'> & {
  name: string
  to?: string
  comments?: number
}

const COUNTED_IN = 2
const MAX_COMMENTS = 200

export const commentCount = new ShardedCounter<Id<'posts'>>(
  components.shardedCounter,
  { defaultShards: COUNTED_IN },
)

const isOld = (row: Row): row is OldRow | Extract<Row, { type: 'vote' }> =>
  'type' in row

export const nameOf = (townspersonId: string): string =>
  findTownsperson(townspersonId)?.name ?? 'Someone'

export function writtenIn(row: Row | null): Written | null {
  if (!row) return null
  if (!isOld(row)) {
    const { townspersonId, name } = row
    return { ...row, name: townspersonId ? nameOf(townspersonId) : name! }
  }
  if (row.type === 'vote') return null
  const { _id, _creationTime, author, name, text, score, hidden } = row
  return {
    ...{ _id, _creationTime, name, text, score, hidden },
    ...(author.kind === 'player'
      ? { userId: author.id }
      : { townspersonId: author.id }),
    ...(row.type === 'comment'
      ? { postId: row.postId, to: row.to }
      : { comments: row.comments }),
  }
}

export const writtenAt = async (ctx: QueryCtx, id: Id<'posts'>) =>
  writtenIn(await ctx.db.get('posts', id))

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
  return rows.flatMap((row) => writtenIn(row) ?? []).reverse()
}

export const countComments = async (
  ctx: QueryCtx,
  { _id, comments = 0 }: Written,
): Promise<number> => comments + (await commentCount.count(ctx, _id))

const lastCommentBy = (
  ctx: QueryCtx,
  postId: Id<'posts'>,
  name: string,
  before: number,
) =>
  ctx.db
    .query('posts')
    .withIndex('by_name', (q) => q.eq('name', name).lt('_creationTime', before))
    .order('desc')
    .filter((q) => q.eq(q.field('postId'), postId))
    .first()

export async function movePost(ctx: MutationCtx, row: Row): Promise<void> {
  if (!isOld(row)) return
  if (row.type === 'vote') return await moveVote(ctx, row)
  const { _id, _creationTime, to, comments, ...written } = writtenIn(row)!
  const { postId, townspersonId, name } = written
  const answered =
    to && postId && (await lastCommentBy(ctx, postId, to, _creationTime))
  for (const { flat, by } of row.reports ?? [])
    await ctx.db.insert('reports', {
      ...{ postId: _id, householdId: flat, userId: by },
    })
  if (comments) await commentCount.add(ctx, _id, comments)
  await ctx.db.replace('posts', _id, {
    ...written,
    name: townspersonId ? undefined : name,
    replyToId: answered ? answered._id : undefined,
  })
}

export async function gatherPost(ctx: MutationCtx, row: Row): Promise<void> {
  if (isOld(row)) {
    if (row.type !== 'post') return
    const comments = await countComments(ctx, writtenIn(row)!)
    if (comments === row.comments) return
    await commentCount.reset(ctx, row._id)
    await ctx.db.patch('posts', row._id, { comments })
    return
  }
  const { _id, _creationTime: at, userId, townspersonId, ...rest } = row
  const { text, score, hidden, postId, replyToId } = rest
  const { name } = writtenIn(row)!
  const written = {
    ...{ name, text, score, hidden, at },
    author: userId
      ? { kind: 'player' as const, id: userId }
      : { kind: 'townsperson' as const, id: townspersonId! },
  }
  if (postId) {
    const answered = replyToId && (await writtenAt(ctx, replyToId))
    const to = answered ? answered.name : undefined
    await ctx.db.replace('posts', _id, {
      ...{ type: 'comment', postId, to, ...written },
    })
    return
  }
  const comments = await commentCount.count(ctx, _id)
  await commentCount.reset(ctx, _id)
  await ctx.db.replace('posts', _id, { type: 'post', comments, ...written })
}

export const reportIn = (
  report: OldReport | NewReport,
): Pick<NewReport, 'postId' | 'householdId' | 'userId'> =>
  'by' in report
    ? {
        postId: report.postId,
        householdId: report.flat,
        userId: report.by,
      }
    : report

export async function moveReport(
  ctx: MutationCtx,
  report: Doc<'reports'>,
): Promise<void> {
  if ('by' in report)
    await ctx.db.replace('reports', report._id, reportIn(report))
}

export async function gatherReport(
  ctx: MutationCtx,
  report: Doc<'reports'>,
): Promise<void> {
  if ('by' in report) return
  const { postId, householdId, userId } = report
  await ctx.db.replace('reports', report._id, {
    ...{ postId, flat: householdId, by: userId },
  })
}
