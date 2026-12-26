import { getAuthUserId } from '@convex-dev/auth/server'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { select } from '../lib/select'
import { requireHousehold } from '../lib/access'
import { REFUSALS, doingOf } from '../lib/doing'
import type { Hooks } from '../lib/features'
import type { ForumPlayer, News } from '../lib/forum'
import {
  COMMENT_COOLDOWN_MS,
  MAX_COMMENT_LENGTH,
  MAX_HIDDEN,
  MAX_POST_LENGTH,
  POST_COOLDOWN_MS,
  RANT_ABOUT_FLAT_EVERY_MS,
  REPORTS_TO_HIDE,
  answerTo,
  checkName,
  checkText,
  rantAbout,
  replyTo,
  waitSeconds,
} from '../lib/forum'
import { FIRST_POSTS } from '../lib/forumLines'
import { internalMutation, mutation, query } from '../lib/functions'
import {
  commentCount,
  commentsOn,
  countComments,
  movePost,
  nameOf,
  reportIn,
  writtenAt,
  writtenIn,
} from '../lib/posts'
import type { Written } from '../lib/posts'
import { homeIdOf, userOf, usersIn } from '../lib/users'
import { setVote, voteBy } from '../lib/votes'
import { getHousehold, patchHousehold, playerPatcher } from '../lib/household'

const MINUTE = 60_000
const TOWN_ANSWERS_AFTER_MS = [
  { min: 8_000, max: 25_000 },
  { min: 45_000, max: 2 * MINUTE },
] as const
const COMEBACK_MS = { min: 6_000, max: 20_000 } as const
const TOWN_COMPLAINS_WITHIN_MS = 20 * MINUTE
const BATCH = 200
const FORGET_AT_ONCE = 20

const within = ({ min, max }: { min: number; max: number }) =>
  min + Math.random() * (max - min)
const isBy = (row: Written, userId: Id<'users'>) => row.userId === userId

const patchForum = playerPatcher('forum')

async function readerOf(ctx: QueryCtx, householdId: Id<'households'>) {
  const userId = await getAuthUserId(ctx)
  const home = await getHousehold(ctx, householdId, 'forum')
  if (!userId || !home || (await homeIdOf(ctx, userId)) !== householdId)
    return null
  return { userId, forum: home.forum?.players?.[userId] ?? {} }
}

async function requireWriter(ctx: MutationCtx) {
  const { user, household } = await requireHousehold(ctx, 'players', 'forum')
  const { state } = doingOf(user, household, Date.now())
  if (state === 'dead' || state === 'down' || state === 'asleep')
    throw new ConvexError(REFUSALS[state])
  const forum = household.forum?.players?.[user._id] ?? {}
  return { user, household, forum, state }
}

async function show(ctx: QueryCtx, row: Written, userId: Id<'users'>) {
  const answered = row.replyToId && (await writtenAt(ctx, row.replyToId))
  return {
    ...select(row, ['_id', 'name', 'text', 'score']),
    at: row._creationTime,
    comments: row.postId ? 0 : await countComments(ctx, row),
    townsperson: row.townspersonId ?? null,
    mine: isBy(row, userId),
    myVote: isBy(row, userId) ? 0 : await voteBy(ctx, row._id, { userId }),
    to: (answered ? answered.name : row.to) ?? null,
  }
}

const mine = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    const reader = await readerOf(ctx, householdId)
    if (!reader) return null
    return { name: reader.forum.name ?? null, news: reader.forum.news ?? null }
  },
})

const posts = query({
  args: {
    householdId: v.id('households'),
    sort: v.union(v.literal('new'), v.literal('top')),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { householdId, sort, paginationOpts }) => {
    const reader = await readerOf(ctx, householdId)
    if (!reader) return { page: [], isDone: true, continueCursor: '' }
    const rows = ctx.db.query('posts')
    const result = await (
      sort === 'top'
        ? rows.withIndex('by_postId_and_hidden_and_score', (q) =>
            q.eq('postId', undefined).eq('hidden', false),
          )
        : rows.withIndex('by_postId_and_hidden', (q) =>
            q.eq('postId', undefined).eq('hidden', false),
          )
    )
      .order('desc')
      .paginate(paginationOpts)
    const page = result.page
      .flatMap((row) => writtenIn(row) ?? [])
      .filter(({ _id }) => !reader.forum.hidden?.includes(_id))
    return {
      ...result,
      page: await Promise.all(page.map((row) => show(ctx, row, reader.userId))),
    }
  },
})

const thread = query({
  args: { householdId: v.id('households'), postId: v.id('posts') },
  handler: async (ctx, { householdId, postId }) => {
    const reader = await readerOf(ctx, householdId)
    const post = await openPost(ctx, postId)
    if (!reader || !post) return null
    const comments = (await commentsOn(ctx, postId)).filter(
      ({ _id }) => !reader.forum.hidden?.includes(_id),
    )
    return {
      post: await show(ctx, post, reader.userId),
      comments: await Promise.all(
        comments.map((row) => show(ctx, row, reader.userId)),
      ),
    }
  },
})

async function openPost(ctx: QueryCtx, id: Id<'posts'>) {
  const row = await writtenAt(ctx, id)
  return row && !row.postId && !row.hidden ? row : null
}

const visit = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx, 'forum')
    if (household.forum?.players?.[user._id]?.news)
      await patchForum(ctx, household._id, user._id, () => ({
        news: undefined,
      }))
    if (!(await ctx.db.query('posts').first())) await writeFirstPosts(ctx)
    return null
  },
})

async function writeFirstPosts(ctx: MutationCtx) {
  for (const { score, answers, ...line } of FIRST_POSTS) {
    const postId = await writeAsTown(ctx, line, { score })
    for (const answer of answers) await writeAsTown(ctx, answer, { postId })
  }
}

type NewPost = Pick<Written, 'text'> &
  Partial<
    Pick<
      Written,
      'userId' | 'townspersonId' | 'name' | 'score' | 'postId' | 'replyToId'
    >
  >

const writeAsTown = (
  ctx: MutationCtx,
  { by, text }: { by: string; text: string },
  about: Pick<NewPost, 'score' | 'postId' | 'replyToId'> = {},
) => write(ctx, { ...about, townspersonId: by, text })

async function write(ctx: MutationCtx, row: NewPost) {
  if (row.postId) await commentCount.inc(ctx, row.postId)
  return await ctx.db.insert('posts', { score: 0, ...row, hidden: false })
}

async function tell(
  ctx: MutationCtx,
  userId: Id<'users'>,
  last: Omit<News, 'count'>,
) {
  const user = await userOf(ctx, userId)
  if (!user?.householdId) return
  await patchForum(ctx, user.householdId, userId, ({ news }) => ({
    news: { count: (news?.count ?? 0) + 1, ...last },
  }))
}

const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const { user, household } = await requireWriter(ctx)
    const partner = (await usersIn(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    const checked = checkName(args.name, {
      own: user.name ?? '',
      partner: partner?.name,
    })
    if ('problem' in checked) throw new ConvexError(checked.problem)
    const used = await ctx.db
      .query('posts')
      .withIndex('by_name', (q) => q.eq('name', checked.text))
      .first()
    const usedBy = writtenIn(used)
    if (usedBy && !isBy(usedBy, user._id))
      throw new ConvexError('Someone is already angry under that name.')
    await patchForum(ctx, household._id, user._id, () => ({
      name: checked.text,
    }))
    return null
  },
})

function requireName(forum: ForumPlayer) {
  if (!forum.name) throw new ConvexError('Pick a name first.')
  return forum.name
}

function requireWait(last: number | undefined, cooldown: number, now: number) {
  const seconds = waitSeconds(last, cooldown, now)
  if (seconds > 0)
    throw new ConvexError(`Breathe. You can write again in ${seconds} s.`)
}

const post = mutation({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const { user, household, forum, state } = await requireWriter(ctx)
    const name = requireName(forum)
    const now = Date.now()
    requireWait(forum.postedAt, POST_COOLDOWN_MS, now)
    const checked = checkText(args.text, MAX_POST_LENGTH)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    const postId = await write(ctx, {
      userId: user._id,
      name,
      text: checked.text,
    })
    await patchForum(ctx, household._id, user._id, () => ({ postedAt: now }))
    for (const delay of TOWN_ANSWERS_AFTER_MS)
      await ctx.scheduler.runAfter(within(delay), internal.model.forum.answer, {
        postId,
        from: state === 'work' || state === 'jail' ? state : null,
      })
    return postId
  },
})

export const answer = internalMutation({
  args: {
    postId: v.id('posts'),
    from: v.union(v.null(), v.literal('work'), v.literal('jail')),
  },
  returns: v.null(),
  handler: async (ctx, { postId, from }) => {
    const post = await openPost(ctx, postId)
    if (!post) return null
    const said = await saidBy(ctx, postId)
    const line = answerTo(post.text, { from, said, random: Math.random })
    if (!line) return null
    await writeAsTown(ctx, line, { postId })
    await setVote(ctx, post, { townspersonId: line.by }, line.vote)
    if (post.userId)
      await tell(ctx, post.userId, {
        postId,
        from: nameOf(line.by),
        what: 'answer',
      })
    return null
  },
})

const saidBy = async (ctx: QueryCtx, postId: Id<'posts'>) =>
  (await commentsOn(ctx, postId)).map((row) => ({
    by: row.townspersonId ?? null,
    text: row.text,
  }))

const comment = mutation({
  args: { postId: v.id('posts'), text: v.string() },
  handler: async (ctx, { postId, ...args }) => {
    const { user, household, forum } = await requireWriter(ctx)
    const name = requireName(forum)
    const now = Date.now()
    requireWait(forum.commentedAt, COMMENT_COOLDOWN_MS, now)
    const checked = checkText(args.text, MAX_COMMENT_LENGTH)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    const post = await openPost(ctx, postId)
    if (!post) throw new ConvexError('That post is gone.')
    const commentId = await write(ctx, {
      userId: user._id,
      name,
      text: checked.text,
      postId,
    })
    await patchForum(ctx, household._id, user._id, () => ({
      commentedAt: now,
    }))
    if (post.userId && !isBy(post, user._id))
      await tell(ctx, post.userId, { postId, from: name, what: 'answer' })
    await ctx.scheduler.runAfter(
      within(COMEBACK_MS),
      internal.model.forum.comeback,
      {
        commentId,
      },
    )
    return null
  },
})

export const comeback = internalMutation({
  args: { commentId: v.id('posts') },
  returns: v.null(),
  handler: async (ctx, { commentId }) => {
    const comment = await writtenAt(ctx, commentId)
    if (!comment?.postId || comment.hidden) return null
    const post = await openPost(ctx, comment.postId)
    if (!post) return null
    const line = replyTo(comment.text, {
      author: post.townspersonId ?? null,
      said: await saidBy(ctx, post._id),
      random: Math.random,
    })
    if (!line) return null
    await writeAsTown(ctx, line, {
      postId: post._id,
      replyToId: commentId,
    })
    if (comment.userId)
      await tell(ctx, comment.userId, {
        postId: post._id,
        from: nameOf(line.by),
        what: 'answer',
      })
    return null
  },
})

async function requireWritten(ctx: MutationCtx, id: Id<'posts'>) {
  const row = await writtenAt(ctx, id)
  if (!row || row.hidden) throw new ConvexError('That is gone.')
  return row
}

const vote = mutation({
  args: {
    id: v.id('posts'),
    value: v.union(v.literal(1), v.literal(-1), v.literal(0)),
  },
  handler: async (ctx, { id, value }) => {
    const { user } = await requireWriter(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id))
      throw new ConvexError('Of course you agree with yourself.')
    await setVote(ctx, row, { userId: user._id }, value)
    return null
  },
})

const hiding = (player: ForumPlayer, id: Id<'posts'>, hidden: boolean) => {
  const others = (player.hidden ?? []).filter((one) => one !== id)
  return { hidden: (hidden ? [...others, id] : others).slice(-MAX_HIDDEN) }
}

const hide = mutation({
  args: { id: v.id('posts'), hidden: v.boolean() },
  handler: async (ctx, { id, hidden }) => {
    const { user, household } = await requireHousehold(ctx)
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, hidden),
    )
    return null
  },
})

const report = mutation({
  args: { id: v.id('posts') },
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id)) throw new ConvexError('You wrote that yourself.')
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, true),
    )
    if (row.townspersonId) return null
    await movePost(ctx, (await ctx.db.get('posts', id))!)
    const reports = await reportsOn(ctx, id)
    if (reports.length >= REPORTS_TO_HIDE) return null
    const mine = { householdId: household._id, userId: user._id }
    if (
      reports.some(
        ({ householdId, userId }) =>
          householdId === mine.householdId || userId === mine.userId,
      )
    )
      return null
    await ctx.db.insert('reports', { postId: id, ...mine })
    if (reports.length + 1 === REPORTS_TO_HIDE)
      await ctx.db.patch('posts', id, { hidden: true })
    return null
  },
})

async function reportsOn(ctx: QueryCtx, postId: Id<'posts'>) {
  const reports = await ctx.db
    .query('reports')
    .withIndex('by_postId', (q) => q.eq('postId', postId))
    .take(REPORTS_TO_HIDE)
  return reports.map(reportIn)
}

const remove = mutation({
  args: { id: v.id('posts') },
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    const row = await writtenAt(ctx, id)
    if (!row) return null
    if (!isBy(row, user._id)) throw new ConvexError('That is not yours.')
    if (row.postId) await commentCount.dec(ctx, row.postId)
    await patchForum(ctx, household._id, user._id, ({ news }) => ({
      news: news?.postId === id ? undefined : news,
    }))
    await ctx.db.delete('posts', id)
    await ctx.scheduler.runAfter(0, internal.model.forum.clear, { id })
    return null
  },
})

export async function forgetAuthor(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<boolean> {
  const own = await ctx.db
    .query('posts')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .take(FORGET_AT_ONCE)
  const old = await ctx.db
    .query('posts')
    .withIndex('by_author', (q) =>
      q.eq('author', { kind: 'player', id: userId }),
    )
    .take(FORGET_AT_ONCE)
  const rows = [...own, ...old]
  for (const row of rows) {
    const written = writtenIn(row)
    if (written) {
      await ctx.scheduler.runAfter(0, internal.model.forum.clear, {
        id: row._id,
      })
      if (written.postId) await forgetComment(ctx, written)
    } else await takeBackOldVote(ctx, row)
    await ctx.db.delete('posts', row._id)
  }
  const reports = [
    ...(await ctx.db
      .query('reports')
      .withIndex('by_userId', (q) => q.eq('userId', userId))
      .take(BATCH)),
    ...(await ctx.db
      .query('reports')
      .withIndex('by_by', (q) => q.eq('by', userId))
      .take(BATCH)),
  ]
  for (const { _id } of reports) await ctx.db.delete('reports', _id)
  const votes = await ctx.db
    .query('votes')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .take(FORGET_AT_ONCE)
  for (const { postId, _id } of votes) {
    const about = await writtenAt(ctx, postId)
    if (about) await setVote(ctx, about, { userId }, 0)
    else await ctx.db.delete('votes', _id)
  }
  return rows.length > 0 || reports.length > 0 || votes.length > 0
}

async function takeBackOldVote(ctx: MutationCtx, row: Doc<'posts'>) {
  if (!('votedOn' in row)) return
  const about = await writtenAt(ctx, row.votedOn)
  if (about)
    await ctx.db.patch('posts', about._id, { score: about.score - row.value })
}

async function forgetComment(ctx: MutationCtx, comment: Written) {
  const { _id: commentId, name } = comment
  const postId = comment.postId!
  await commentCount.dec(ctx, postId)
  for (const { _id, to, replyToId } of await commentsOn(ctx, postId)) {
    if (to === name) await ctx.db.patch('posts', _id, { to: undefined })
    if (replyToId === commentId)
      await ctx.db.patch('posts', _id, { replyToId: undefined })
  }
  const author = (await writtenAt(ctx, postId))?.userId
  const householdId = author && (await userOf(ctx, author))?.householdId
  if (householdId)
    await patchForum(ctx, householdId, author, ({ news }) => ({
      news: news?.from === name ? undefined : news,
    }))
}

export const clear = internalMutation({
  args: { id: v.id('posts') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_postId_and_userId_and_townspersonId', (q) =>
        q.eq('postId', id),
      )
      .take(BATCH)
    const oldVotes = await ctx.db
      .query('posts')
      .withIndex('by_votedOn_and_author', (q) => q.eq('votedOn', id))
      .take(BATCH)
    const comments = await ctx.db
      .query('posts')
      .withIndex('by_postId_and_hidden', (q) => q.eq('postId', id))
      .take(BATCH)
    const reports = await ctx.db
      .query('reports')
      .withIndex('by_postId', (q) => q.eq('postId', id))
      .take(BATCH)
    for (const { _id } of reports) await ctx.db.delete('reports', _id)
    for (const { _id } of votes) await ctx.db.delete('votes', _id)
    for (const { _id } of [...oldVotes, ...comments])
      await ctx.db.delete('posts', _id)
    for (const { _id } of comments)
      await ctx.scheduler.runAfter(0, internal.model.forum.clear, { id: _id })
    await commentCount.reset(ctx, id)
    if ([votes, oldVotes, comments].some(({ length }) => length === BATCH))
      await ctx.scheduler.runAfter(0, internal.model.forum.clear, { id })
    return null
  },
})

export const hooks: Hooks<'forum'> = {
  event: async (ctx, { householdId }) => {
    const now = Date.now()
    const household = await getHousehold(ctx, householdId, 'forum')
    if (
      !household ||
      (household.forum?.rantedAt ?? 0) + RANT_ABOUT_FLAT_EVERY_MS > now
    )
      return false
    const happened = await ctx.db
      .query('events')
      .withIndex('by_householdId', (q) =>
        q
          .eq('householdId', householdId)
          .gt('_creationTime', now - TOWN_COMPLAINS_WITHIN_MS),
      )
      .order('desc')
      .take(10)
    const newest = await ctx.db
      .query('posts')
      .withIndex('by_postId_and_hidden', (q) =>
        q.eq('postId', undefined).eq('hidden', false),
      )
      .order('desc')
      .take(50)
    const line = rantAbout(
      happened.flatMap(({ kind }) => kind ?? []),
      newest.flatMap((row) => writtenIn(row)?.text ?? []),
      Math.random,
    )
    if (!line) return false
    if (newest.length === 0) await writeFirstPosts(ctx)
    const postId = await writeAsTown(ctx, line)
    await patchHousehold(ctx, household, 'forum', ({ forum }) => ({
      forum: { ...forum, rantedAt: now },
    }))
    const from = nameOf(line.by)
    for (const { _id } of await usersIn(ctx, householdId))
      await tell(ctx, _id, { postId, from, what: 'rant' })
    return true
  },

  movingOut: async (ctx, { householdId, userId }) => {
    let kept: ForumPlayer | undefined
    await patchHousehold(ctx, { _id: householdId }, 'forum', ({ forum }) => {
      const { [userId]: leaver, ...players } = forum?.players ?? {}
      kept = leaver
      return { forum: { ...forum, players } }
    })
    return kept
  },
  movedIn: async (ctx, { householdId, userId }, kept) => {
    if (kept) await patchForum(ctx, householdId, userId, () => kept)
  },
}

export const forumApi = {
  mine,
  posts,
  thread,
  visit,
  setName,
  post,
  comment,
  vote,
  hide,
  report,
  remove,
}
