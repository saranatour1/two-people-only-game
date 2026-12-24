import { getAuthUserId } from '@convex-dev/auth/server'
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server'
import type { Infer } from 'convex/values'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireHousehold } from './lib/access'
import { REFUSALS, doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import type { Author, ForumPlayer, News } from './lib/forum'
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
  newsValidator,
  rantAbout,
  replyTo,
  waitSeconds,
} from './lib/forum'
import { FIRST_POSTS } from './lib/forumLines'
import { internalMutation, mutation } from './lib/functions'
import { patchHousehold } from './lib/house'
import { usersIn } from './lib/residents'
import { findTownsperson } from './lib/townspeople'

const MINUTE = 60_000
/** When the town answers a post: once soon, and once more later. */
const TOWN_ANSWERS_AFTER_MS = [
  { min: 8_000, max: 25_000 },
  { min: 45_000, max: 2 * MINUTE },
] as const
const COMEBACK_MS = { min: 6_000, max: 20_000 } as const
/** How far back something can lie for the town to complain about it. */
const TOWN_COMPLAINS_WITHIN_MS = 20 * MINUTE
/** The newest comments of a thread. Older ones are not shown. */
const MAX_COMMENTS = 200
const BATCH = 200
/** Fewer, because each comment looks at the whole thread around it. */
const FORGET_AT_ONCE = 20

type Written = Extract<Doc<'posts'>, { type: 'post' | 'comment' }>
type Post = Extract<Doc<'posts'>, { type: 'post' }>
type Comment = Extract<Doc<'posts'>, { type: 'comment' }>
const isPost = (row: Doc<'posts'>): row is Post => row.type === 'post'
const isComment = (row: Doc<'posts'>): row is Comment => row.type === 'comment'

const within = ({ min, max }: { min: number; max: number }) =>
  min + Math.random() * (max - min)
const isBy = ({ author }: Written, userId: Id<'users'>) =>
  author.kind === 'player' && author.id === userId
const townspersonOf = ({ author }: Written) =>
  author.kind === 'townsperson' ? author.id : null

async function patchForum(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (player: ForumPlayer) => Partial<ForumPlayer>,
) {
  await patchHousehold(ctx, { _id: householdId }, ({ forum }) => {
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

/** Like pet.place: takes the flat, so that it never reads `users`. */
async function readerOf(ctx: QueryCtx, householdId: Id<'households'>) {
  const userId = await getAuthUserId(ctx)
  const home = await ctx.db.get('households', householdId)
  if (!userId || !home?.residents?.includes(userId)) return null
  return { userId, forum: home.forum?.players?.[userId] ?? {} }
}

/** People complain from work, jail and hospital, but not in their sleep. */
async function requireWriter(ctx: MutationCtx) {
  const { user, household } = await requireHousehold(ctx)
  const { state } = doingOf(user, household, Date.now())
  if (state === 'dead' || state === 'down' || state === 'asleep')
    throw new ConvexError(REFUSALS[state])
  const forum = household.forum?.players?.[user._id] ?? {}
  return { user, household, forum, state }
}

const shownValidator = v.object({
  _id: v.id('posts'),
  name: v.string(),
  text: v.string(),
  at: v.number(),
  score: v.number(),
  /** 0 for a comment. */
  comments: v.number(),
  /** Their id in lib/townspeople.ts, or null for a player. */
  townsperson: v.union(v.null(), v.string()),
  mine: v.boolean(),
  /** The player a townsperson answers. */
  to: v.union(v.null(), v.string()),
  myVote: v.union(v.literal(1), v.literal(-1), v.literal(0)),
})

async function voteOf(ctx: QueryCtx, votedOn: Id<'posts'>, author: Author) {
  const vote = await ctx.db
    .query('posts')
    .withIndex('by_votedOn_and_author', (q) =>
      q.eq('votedOn', votedOn).eq('author', author),
    )
    .unique()
  return vote?.type === 'vote' ? vote : null
}

/** What others get to see. Never who wrote it, not even to their partner. */
async function show(
  ctx: QueryCtx,
  row: Written,
  userId: Id<'users'>,
): Promise<Infer<typeof shownValidator>> {
  const vote = await voteOf(ctx, row._id, { kind: 'player', id: userId })
  return {
    _id: row._id,
    name: row.name,
    text: row.text,
    at: row.at,
    score: row.score,
    comments: row.type === 'post' ? row.comments : 0,
    townsperson: townspersonOf(row),
    mine: isBy(row, userId),
    to: (row.type === 'comment' && row.to) || null,
    myVote: vote?.value ?? 0,
  }
}

/** Your own name on the forum, and what you have not seen yet. */
export const mine = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      name: v.union(v.null(), v.string()),
      news: v.union(v.null(), newsValidator),
    }),
  ),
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
  returns: paginationResultValidator(shownValidator),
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

/** A post and what people said about it. Null once it is gone. */
export const thread = query({
  args: { householdId: v.id('households'), postId: v.id('posts') },
  returns: v.union(
    v.null(),
    v.object({ post: shownValidator, comments: v.array(shownValidator) }),
  ),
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

/** Oldest first, as people read them. */
async function commentsOn(ctx: QueryCtx, postId: Id<'posts'>) {
  const rows = await ctx.db
    .query('posts')
    .withIndex('by_postId', (q) => q.eq('postId', postId))
    .order('desc')
    .take(MAX_COMMENTS)
  return rows.filter(isComment).reverse()
}

/** Opening the forum. The first visitor ever finds the town already there. */
export const visit = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx)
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

/** Puts a line of the town on the forum, as a post or under one. */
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
    author: { kind: 'townsperson', id: by },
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
  }: Pick<Written, 'author' | 'name' | 'text' | 'at' | 'score'> & {
    postId?: Id<'posts'>
    to?: string
  },
) {
  const fresh = { ...row, hidden: false }
  if (!postId)
    return await ctx.db.insert('posts', { type: 'post', comments: 0, ...fresh })
  const post = await ctx.db.get('posts', postId)
  if (post?.type === 'post')
    await ctx.db.patch('posts', postId, { comments: post.comments + 1 })
  return await ctx.db.insert('posts', { type: 'comment', postId, to, ...fresh })
}

/** Tells a player what is new for them. Nobody hears it without a flat. */
async function tell(
  ctx: MutationCtx,
  userId: Id<'users'>,
  last: Omit<News, 'count'>,
) {
  const user = await ctx.db.get('users', userId)
  if (!user?.householdId) return
  await patchForum(ctx, user.householdId, userId, ({ news }) => ({
    news: { count: (news?.count ?? 0) + 1, ...last },
  }))
}

export const setName = mutation({
  args: { name: v.string() },
  returns: v.null(),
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
  returns: v.id('posts'),
  handler: async (ctx, args) => {
    const { user, household, forum, state } = await requireWriter(ctx)
    const name = requireName(forum)
    const now = Date.now()
    requireWait(forum.postedAt, POST_COOLDOWN_MS, now)
    const checked = checkText(args.text, MAX_POST_LENGTH)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    const postId = await write(ctx, {
      author: { kind: 'player', id: user._id },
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

/** Someone from the town answers a player's post, and votes on it. */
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
    await setVote(ctx, postId, { kind: 'townsperson', id: line.by }, line.vote)
    if (post.author.kind === 'player')
      await tell(ctx, post.author.id, {
        postId,
        from: findTownsperson(line.by)?.name ?? 'Someone',
        what: 'answer',
      })
    return null
  },
})

/** What the townspeople and the players said so far, with null for players. */
const saidBy = async (ctx: QueryCtx, postId: Id<'posts'>) =>
  (await commentsOn(ctx, postId)).map((row) => ({
    by: townspersonOf(row),
    text: row.text,
  }))

export const comment = mutation({
  args: { postId: v.id('posts'), text: v.string() },
  returns: v.null(),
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
      author: { kind: 'player', id: user._id },
      name,
      text: checked.text,
      at: now,
      score: 0,
      postId,
    })
    await patchForum(ctx, household._id, user._id, () => ({
      commentedAt: now,
    }))
    if (post.author.kind === 'player' && post.author.id !== user._id)
      await tell(ctx, post.author.id, { postId, from: name, what: 'answer' })
    await ctx.scheduler.runAfter(within(COMEBACK_MS), internal.forum.comeback, {
      commentId,
    })
    return null
  },
})

/** Whoever from the town is in the thread does not let a player have the last word. */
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
    if (comment.author.kind === 'player')
      await tell(ctx, comment.author.id, {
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

/** Votes, changes a vote, or takes it back with 0. */
async function setVote(
  ctx: MutationCtx,
  votedOn: Id<'posts'>,
  author: Author,
  value: 1 | -1 | 0,
) {
  const before = await voteOf(ctx, votedOn, author)
  if (value === (before?.value ?? 0)) return
  if (before) await ctx.db.delete('posts', before._id)
  if (value !== 0)
    await ctx.db.insert('posts', { type: 'vote', votedOn, author, value })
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
  returns: v.null(),
  handler: async (ctx, { id, value }) => {
    const { user } = await requireWriter(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id))
      throw new ConvexError('Of course you agree with yourself.')
    await setVote(ctx, id, { kind: 'player', id: user._id }, value)
    return null
  },
})

const hiding = (player: ForumPlayer, id: Id<'posts'>, hidden: boolean) => {
  const others = (player.hidden ?? []).filter((one) => one !== id)
  return { hidden: (hidden ? [...others, id] : others).slice(-MAX_HIDDEN) }
}

/** Takes a post or comment out of your own view, or puts it back. */
export const hide = mutation({
  args: { id: v.id('posts'), hidden: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, hidden }) => {
    const { user, household } = await requireHousehold(ctx)
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, hidden),
    )
    return null
  },
})

/**
 * Hides something for you, and for everyone once enough flats agree. The owner
 * can bring it back by setting `hidden` to false in the Convex dashboard. Later
 * reports do not hide it again.
 */
export const report = mutation({
  args: { id: v.id('posts') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    const row = await requireWritten(ctx, id)
    if (isBy(row, user._id)) throw new ConvexError('You wrote that yourself.')
    await patchForum(ctx, household._id, user._id, (player) =>
      hiding(player, id, true),
    )
    // The town's own lines are all known.
    if (townspersonOf(row)) return null
    await moveReportsOf(ctx, row)
    const reports = await reportsOn(ctx, id)
    // Enough flats have agreed before, and somebody has brought it back.
    if (reports.length >= REPORTS_TO_HIDE) return null
    const mine = { flat: household._id, by: user._id }
    // One for each flat and person: neither a pair nor someone who keeps moving
    // can hide a post alone.
    if (reports.some(({ flat, by }) => flat === mine.flat || by === mine.by))
      return null
    await ctx.db.insert('reports', { postId: id, ...mine })
    if (reports.length + 1 === REPORTS_TO_HIDE)
      await ctx.db.patch('posts', id, { hidden: true })
    return null
  },
})

/** Never more than it takes to hide something. */
const reportsOn = (ctx: QueryCtx, postId: Id<'posts'>) =>
  ctx.db
    .query('reports')
    .withIndex('by_postId', (q) => q.eq('postId', postId))
    .take(REPORTS_TO_HIDE)

/** Takes the reports off a row from before they had a table of their own. */
async function moveReportsOf(ctx: MutationCtx, row: Doc<'posts'>) {
  if (row.type === 'vote' || !row.reports) return 0
  for (const report of row.reports)
    await ctx.db.insert('reports', { postId: row._id, ...report })
  await ctx.db.patch('posts', row._id, { reports: undefined })
  return row.reports.length
}

/**
 * Moves the reports off the posts, for a deployment from before the table:
 * `npx convex run forum:moveReports`. All are moved once it answers with
 * `next: null`. Until then, run it again with that `next` as the `cursor`. A
 * second time does no harm.
 */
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
  returns: v.null(),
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

/**
 * Deletes what a player wrote, voted and reported, bit by bit. False once there
 * is nothing left.
 */
export async function forgetAuthor(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<boolean> {
  const author = { kind: 'player' as const, id: userId }
  const rows = await ctx.db
    .query('posts')
    .withIndex('by_author', (q) => q.eq('author', author))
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
  const reports = await ctx.db
    .query('reports')
    .withIndex('by_by', (q) => q.eq('by', userId))
    .take(BATCH)
  for (const { _id } of reports) await ctx.db.delete('reports', _id)
  return rows.length > 0 || reports.length > 0
}

/** Under somebody else's post, the town may have answered them by name. */
async function forgetComment(ctx: MutationCtx, { postId, name }: Comment) {
  const post = await ctx.db.get('posts', postId)
  if (post?.type !== 'post') return
  await ctx.db.patch('posts', postId, { comments: post.comments - 1 })
  for (const { _id, to } of await commentsOn(ctx, postId))
    if (to === name) await ctx.db.patch('posts', _id, { to: undefined })
  if (post.author.kind !== 'player') return
  const { id } = post.author
  const householdId = (await ctx.db.get('users', id))?.householdId
  if (householdId)
    await patchForum(ctx, householdId, id, ({ news }) => ({
      news: news?.from === name ? undefined : news,
    }))
}

/** Deletes the votes, reports and comments of something that is gone, bit by bit. */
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
  /** Someone in town complains about what just happened at your place. */
  event: async (ctx, { householdId }) => {
    const now = Date.now()
    const household = await ctx.db.get('households', householdId)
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
    // The town was there first, even if nobody has opened the forum yet.
    if (newest.length === 0) await writeFirstPosts(ctx)
    const postId = await writeAsTown(ctx, line)
    await patchHousehold(ctx, household, ({ forum }) => ({
      forum: { ...forum, rantedAt: now },
    }))
    const from = findTownsperson(line.by)?.name ?? 'Someone'
    for (const { _id } of await usersIn(ctx, householdId))
      await tell(ctx, _id, { postId, from, what: 'rant' })
    return true
  },

  movingOut: async (ctx, { householdId, userId }) => {
    let kept: ForumPlayer | undefined
    await patchHousehold(ctx, { _id: householdId }, ({ forum }) => {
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
