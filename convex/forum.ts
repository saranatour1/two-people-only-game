import { getAuthUserId } from '@convex-dev/auth/server'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { select } from './lib/select'
import { requireHousehold } from './lib/access'
import { REFUSALS, doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import type { ForumPlayer, News, Writer } from './lib/forum'
import {
  COMMENT_COOLDOWN_MS,
  MAX_COMMENT_LENGTH,
  MAX_HIDDEN,
  MAX_POST_LENGTH,
  POST_COOLDOWN_MS,
  RANT_ABOUT_FLAT_EVERY_MS,
  REPORTS_TO_HIDE,
  answerTo,
  authorOf,
  checkName,
  checkText,
  rantAbout,
  replyTo,
  reporterOf,
  waitSeconds,
  writerOf,
} from './lib/forum'
import { FIRST_POSTS } from './lib/forumLines'
import { internalMutation, mutation, query } from './lib/functions'
import { findTownsperson } from './lib/townspeople'
import { homeIdOf, userOf, usersIn } from './lib/users'
import { getHousehold, patchHousehold } from './lib/household'

const MINUTE = 60_000
const TOWN_ANSWERS_AFTER_MS = [
  { min: 8_000, max: 25_000 },
  { min: 45_000, max: 2 * MINUTE },
] as const
const COMEBACK_MS = { min: 6_000, max: 20_000 } as const
const TOWN_COMPLAINS_WITHIN_MS = 20 * MINUTE
const MAX_COMMENTS = 200
const BATCH = 200
const FORGET_AT_ONCE = 20

type Written = Extract<Doc<'posts'>, { type: 'post' | 'comment' }>
type Post = Extract<Doc<'posts'>, { type: 'post' }>
type Comment = Extract<Doc<'posts'>, { type: 'comment' }>
const isPost = (row: Doc<'posts'>): row is Post => row.type === 'post'
const isComment = (row: Doc<'posts'>): row is Comment => row.type === 'comment'

const within = ({ min, max }: { min: number; max: number }) =>
  min + Math.random() * (max - min)
const isBy = (row: Written, userId: Id<'users'>) =>
  writerOf(row).userId === userId
const townspersonOf = (row: Written) => writerOf(row).townspersonId ?? null

async function patchForum(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (player: ForumPlayer) => Partial<ForumPlayer>,
) {
  await patchHousehold(ctx, { _id: householdId }, 'forum', ({ forum }) => {
    const player = forum?.players?.[userId] ?? {}
    return {
      forum: {
        ...forum,
        players: {
          ...forum?.players,
          [userId]: { ...player, ...change(player) },
        },
      },
    }
  })
}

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

async function voteOf(
  ctx: QueryCtx,
  votedOn: Id<'posts'>,
  { userId, townspersonId }: Writer,
) {
  const author = authorOf({ userId, townspersonId })
  if (!author) return null
  const moved = await ctx.db
    .query('posts')
    .withIndex('by_votedOn_and_userId_and_townspersonId', (q) =>
      q
        .eq('votedOn', votedOn)
        .eq('userId', userId)
        .eq('townspersonId', townspersonId),
    )
    .unique()
  const vote =
    moved ??
    (await ctx.db
      .query('posts')
      .withIndex('by_votedOn_and_author', (q) =>
        q.eq('votedOn', votedOn).eq('author', author),
      )
      .unique())
  return vote?.type === 'vote' ? vote : null
}

async function show(ctx: QueryCtx, row: Written, userId: Id<'users'>) {
  const vote = await voteOf(ctx, row._id, { userId })
  return {
    ...select(row, ['_id', 'name', 'text', 'at', 'score']),
    comments: row.type === 'post' ? row.comments : 0,
    townsperson: townspersonOf(row),
    mine: isBy(row, userId),
    to: (row.type === 'comment' && row.to) || null,
    myVote: vote?.value ?? (0 as const),
  }
}

export const mine = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    const reader = await readerOf(ctx, householdId)
    if (!reader) return null
    return { name: reader.forum.name ?? null, news: reader.forum.news ?? null }
  },
})

export const posts = query({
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
        ? rows.withIndex('by_type_and_hidden_and_score', (q) =>
            q.eq('type', 'post').eq('hidden', false),
          )
        : rows.withIndex('by_type_and_hidden', (q) =>
            q.eq('type', 'post').eq('hidden', false),
          )
    )
      .order('desc')
      .paginate(paginationOpts)
    const page = result.page
      .filter(isPost)
      .filter(({ _id }) => !reader.forum.hidden?.includes(_id))
    return {
      ...result,
      page: await Promise.all(page.map((row) => show(ctx, row, reader.userId))),
    }
  },
})

export const thread = query({
  args: { householdId: v.id('households'), postId: v.id('posts') },
  handler: async (ctx, { householdId, postId }) => {
    const reader = await readerOf(ctx, householdId)
    const post = await ctx.db.get('posts', postId)
    if (!reader || post?.type !== 'post' || post.hidden) return null
    const comments = (await commentsOn(ctx, postId)).filter(
      ({ _id, hidden }) => !hidden && !reader.forum.hidden?.includes(_id),
    )
    return {
      post: await show(ctx, post, reader.userId),
      comments: await Promise.all(
        comments.map((row) => show(ctx, row, reader.userId)),
      ),
    }
  },
})

async function commentsOn(ctx: QueryCtx, postId: Id<'posts'>) {
  const rows = await ctx.db
    .query('posts')
    .withIndex('by_postId', (q) => q.eq('postId', postId))
    .order('desc')
    .take(MAX_COMMENTS)
  return rows.filter(isComment).reverse()
}

export const visit = mutation({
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
  const now = Date.now()
  for (const [index, { score, answers, ...line }] of FIRST_POSTS.entries()) {
    const at = now - (FIRST_POSTS.length - index) * 95 * MINUTE
    const postId = await writeAsTown(ctx, line, { at, score })
    for (const [later, answer] of answers.entries())
      await writeAsTown(ctx, answer, {
        at: at + (later + 1) * 7 * MINUTE,
        postId,
      })
  }
}

async function writeAsTown(
  ctx: MutationCtx,
  { by, text }: { by: string; text: string },
  {
    at = Date.now(),
    score = 0,
    postId,
    to,
  }: { at?: number; score?: number; postId?: Id<'posts'>; to?: string } = {},
) {
  return await write(ctx, {
    townspersonId: by,
    name: findTownsperson(by)?.name ?? 'Someone',
    text,
    at,
    score,
    postId,
    to,
  })
}

async function write(
  ctx: MutationCtx,
  {
    postId,
    to,
    ...row
  }: Pick<Written, 'name' | 'text' | 'at' | 'score'> &
    Writer & { postId?: Id<'posts'>; to?: string },
) {
  const fresh = { ...row, hidden: false }
  if (!postId)
    return await ctx.db.insert('posts', { type: 'post', comments: 0, ...fresh })
  const post = await ctx.db.get('posts', postId)
  if (post?.type === 'post')
    await ctx.db.patch('posts', postId, { comments: post.comments + 1 })
  return await ctx.db.insert('posts', { type: 'comment', postId, to, ...fresh })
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

export const setName = mutation({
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
    if (used && used.type !== 'vote' && !isBy(used, user._id))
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

export const post = mutation({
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
      at: now,
      score: 0,
    })
    await patchForum(ctx, household._id, user._id, () => ({ postedAt: now }))
    for (const delay of TOWN_ANSWERS_AFTER_MS)
      await ctx.scheduler.runAfter(within(delay), internal.forum.answer, {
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
    const post = await ctx.db.get('posts', postId)
    if (post?.type !== 'post' || post.hidden) return null
    const said = await saidBy(ctx, postId)
    const line = answerTo(post.text, { from, said, random: Math.random })
    if (!line) return null
    await writeAsTown(ctx, line, { postId })
    await setVote(ctx, postId, { townspersonId: line.by }, line.vote)
    const { userId } = writerOf(post)
    if (userId)
      await tell(ctx, userId, {
        postId,
        from: findTownsperson(line.by)?.name ?? 'Someone',
        what: 'answer',
      })
    return null
  },
})

const saidBy = async (ctx: QueryCtx, postId: Id<'posts'>) =>
  (await commentsOn(ctx, postId)).map((row) => ({
    by: townspersonOf(row),
    text: row.text,
  }))

export const comment = mutation({
  args: { postId: v.id('posts'), text: v.string() },
  handler: async (ctx, { postId, ...args }) => {
    const { user, household, forum } = await requireWriter(ctx)
    const name = requireName(forum)
    const now = Date.now()
    requireWait(forum.commentedAt, COMMENT_COOLDOWN_MS, now)
    const checked = checkText(args.text, MAX_COMMENT_LENGTH)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    const post = await ctx.db.get('posts', postId)
    if (post?.type !== 'post' || post.hidden)
      throw new ConvexError('That post is gone.')
    const commentId = await write(ctx, {
      userId: user._id,
      name,
      text: checked.text,
      at: now,
      score: 0,
      postId,
    })
    await patchForum(ctx, household._id, user._id, () => ({
      commentedAt: now,
    }))
    const { userId } = writerOf(post)
    if (userId && userId !== user._id)
      await tell(ctx, userId, { postId, from: name, what: 'answer' })
    await ctx.scheduler.runAfter(within(COMEBACK_MS), internal.forum.comeback, {
      commentId,
    })
    return null
  },
})

export const comeback = internalMutation({
  args: { commentId: v.id('posts') },
  returns: v.null(),
  handler: async (ctx, { commentId }) => {
    const comment = await ctx.db.get('posts', commentId)
    if (comment?.type !== 'comment' || comment.hidden) return null
    const post = await ctx.db.get('posts', comment.postId)
    if (post?.type !== 'post' || post.hidden) return null
    const line = replyTo(comment.text, {
      author: townspersonOf(post),
      said: await saidBy(ctx, post._id),
      random: Math.random,
    })
    if (!line) return null
    await writeAsTown(ctx, line, { postId: post._id, to: comment.name })
    const { userId } = writerOf(comment)
    if (userId)
      await tell(ctx, userId, {
        postId: post._id,
        from: findTownsperson(line.by)?.name ?? 'Someone',
        what: 'answer',
      })
    return null
  },
})

async function requireWritten(ctx: MutationCtx, id: Id<'posts'>) {
  const row = await ctx.db.get('posts', id)
  if (!row || row.type === 'vote' || row.hidden)
    throw new ConvexError('That is gone.')
  return row
}

async function setVote(
  ctx: MutationCtx,
  votedOn: Id<'posts'>,
  writer: Writer,
  value: 1 | -1 | 0,
) {
  const before = await voteOf(ctx, votedOn, writer)
  if (value === (before?.value ?? 0)) return
  if (before) await ctx.db.delete('posts', before._id)
  if (value !== 0)
    await ctx.db.insert('posts', { type: 'vote', votedOn, ...writer, value })
  const row = await requireWritten(ctx, votedOn)
  await ctx.db.patch('posts', votedOn, {
    score: row.score + value - (before?.value ?? 0),
  })
}

export const vote = mutation({
  args: {
    id: v.id('posts'),
    value: v.union(v.literal(1), v.literal(-1), v.literal(0)),
  },
  handler: async (ctx, { id, value }) => {
    const { user } = await requireWriter(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id))
      throw new ConvexError('Of course you agree with yourself.')
    await setVote(ctx, id, { userId: user._id }, value)
    return null
  },
})

const hiding = (player: ForumPlayer, id: Id<'posts'>, hidden: boolean) => {
  const others = (player.hidden ?? []).filter((one) => one !== id)
  return { hidden: (hidden ? [...others, id] : others).slice(-MAX_HIDDEN) }
}

export const hide = mutation({
  args: { id: v.id('posts'), hidden: v.boolean() },
  handler: async (ctx, { id, hidden }) => {
    const { user, household } = await requireHousehold(ctx)
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, hidden),
    )
    return null
  },
})

export const report = mutation({
  args: { id: v.id('posts') },
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id)) throw new ConvexError('You wrote that yourself.')
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, true),
    )
    if (townspersonOf(row)) return null
    await moveReportsOf(ctx, row)
    const reports = await reportsOn(ctx, id)
    if (reports.length >= REPORTS_TO_HIDE) return null
    const mine = { householdId: household._id, userId: user._id }
    const isMine = (row: Doc<'reports'>) => {
      const { householdId, userId } = reporterOf(row)
      return householdId === mine.householdId || userId === mine.userId
    }
    if (reports.some(isMine)) return null
    await ctx.db.insert('reports', { postId: id, ...mine })
    if (reports.length + 1 === REPORTS_TO_HIDE)
      await ctx.db.patch('posts', id, { hidden: true })
    return null
  },
})

const reportsOn = (ctx: QueryCtx, postId: Id<'posts'>) =>
  ctx.db
    .query('reports')
    .withIndex('by_postId', (q) => q.eq('postId', postId))
    .take(REPORTS_TO_HIDE)

async function moveReportsOf(ctx: MutationCtx, row: Doc<'posts'>) {
  if (row.type === 'vote' || !row.reports) return 0
  for (const report of row.reports)
    await ctx.db.insert('reports', {
      postId: row._id,
      ...reporterOf(report),
    })
  await ctx.db.patch('posts', row._id, { reports: undefined })
  return row.reports.length
}

export const moveReports = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.object({
    moved: v.number(),
    next: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, { cursor = null }) => {
    const { page, isDone, continueCursor } = await ctx.db
      .query('posts')
      .paginate({ numItems: BATCH, cursor })
    let moved = 0
    for (const row of page) moved += await moveReportsOf(ctx, row)
    return { moved, next: isDone ? null : continueCursor }
  },
})

export const remove = mutation({
  args: { id: v.id('posts') },
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    const row = await ctx.db.get('posts', id)
    if (!row || row.type === 'vote') return null
    if (!isBy(row, user._id)) throw new ConvexError('That is not yours.')
    if (row.type === 'comment') {
      const post = await ctx.db.get('posts', row.postId)
      if (post?.type === 'post')
        await ctx.db.patch('posts', post._id, { comments: post.comments - 1 })
    }
    await patchForum(ctx, household._id, user._id, ({ news }) => ({
      news: news?.postId === id ? undefined : news,
    }))
    await ctx.db.delete('posts', id)
    await ctx.scheduler.runAfter(0, internal.forum.clear, { id })
    return null
  },
})

export async function forgetAuthor(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<boolean> {
  const moved = await ctx.db
    .query('posts')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .take(FORGET_AT_ONCE)
  const rows =
    moved.length > 0
      ? moved
      : await ctx.db
          .query('posts')
          .withIndex('by_author', (q) =>
            q.eq('author', { kind: 'player', id: userId }),
          )
          .take(FORGET_AT_ONCE)
  for (const row of rows) {
    if (row.type === 'vote') {
      const about = await ctx.db.get('posts', row.votedOn)
      if (about && about.type !== 'vote')
        await ctx.db.patch('posts', about._id, {
          score: about.score - row.value,
        })
    } else
      await ctx.scheduler.runAfter(0, internal.forum.clear, { id: row._id })
    if (row.type === 'comment') await forgetComment(ctx, row)
    await ctx.db.delete('posts', row._id)
  }
  const movedReports = await ctx.db
    .query('reports')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .take(BATCH)
  const reports =
    movedReports.length > 0
      ? movedReports
      : await ctx.db
          .query('reports')
          .withIndex('by_by', (q) => q.eq('by', userId))
          .take(BATCH)
  for (const { _id } of reports) await ctx.db.delete('reports', _id)
  return rows.length > 0 || reports.length > 0
}

async function forgetComment(ctx: MutationCtx, { postId, name }: Comment) {
  const post = await ctx.db.get('posts', postId)
  if (post?.type !== 'post') return
  await ctx.db.patch('posts', postId, { comments: post.comments - 1 })
  for (const { _id, to } of await commentsOn(ctx, postId))
    if (to === name) await ctx.db.patch('posts', _id, { to: undefined })
  const { userId } = writerOf(post)
  if (!userId) return
  const householdId = (await userOf(ctx, userId))?.householdId
  if (householdId)
    await patchForum(ctx, householdId, userId, ({ news }) => ({
      news: news?.from === name ? undefined : news,
    }))
}

export const clear = internalMutation({
  args: { id: v.id('posts') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const votes = await ctx.db
      .query('posts')
      .withIndex('by_votedOn_and_author', (q) => q.eq('votedOn', id))
      .take(BATCH)
    const comments = await ctx.db
      .query('posts')
      .withIndex('by_postId', (q) => q.eq('postId', id))
      .take(BATCH)
    const reports = await ctx.db
      .query('reports')
      .withIndex('by_postId', (q) => q.eq('postId', id))
      .take(BATCH)
    for (const { _id } of reports) await ctx.db.delete('reports', _id)
    for (const { _id } of [...votes, ...comments])
      await ctx.db.delete('posts', _id)
    for (const { _id } of comments)
      await ctx.scheduler.runAfter(0, internal.forum.clear, { id: _id })
    if (votes.length === BATCH || comments.length === BATCH)
      await ctx.scheduler.runAfter(0, internal.forum.clear, { id })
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
      .withIndex('by_type_and_hidden', (q) =>
        q.eq('type', 'post').eq('hidden', false),
      )
      .order('desc')
      .take(50)
    const line = rantAbout(
      happened.flatMap(({ kind }) => kind ?? []),
      newest.filter(isPost).map(({ text }) => text),
      Math.random,
    )
    if (!line) return false
    if (newest.length === 0) await writeFirstPosts(ctx)
    const postId = await writeAsTown(ctx, line)
    await patchHousehold(ctx, household, 'forum', ({ forum }) => ({
      forum: { ...forum, rantedAt: now },
    }))
    const from = findTownsperson(line.by)?.name ?? 'Someone'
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
