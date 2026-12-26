import { getAuthUserId } from '@convex-dev/auth/server'
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireUser } from './lib/access'
import { internalMutation, mutation } from './lib/functions'
import { checkText } from './lib/forum'
import { PRIVATE, TOWN, waitSeconds } from './lib/messages'
import { openRoom, roomOf } from './lib/rooms'
import { checkWords } from './lib/words'
import { messagesVisibleFrom, userOf } from './lib/users'

const BATCH = 200
const MOST_UNREAD = 50
const TOWN_SHOWN = 50

async function readerOf(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  const room = user?.householdId && (await roomOf(ctx, user.householdId))
  if (!user || !room || !room.players.includes(user._id)) return null
  return {
    userId: user._id,
    room,
    since: await messagesVisibleFrom(ctx, user._id),
  }
}

export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      _id: v.id('messages'),
      _creationTime: v.number(),
      message: v.string(),
      isMine: v.boolean(),
      movedOut: v.union(v.null(), v.string()),
    }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    const reader = await readerOf(ctx)
    if (!reader) return { page: [], isDone: true, continueCursor: '' }
    const { userId: readerId, room, since } = reader
    const result = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) =>
        q.eq('roomId', room._id).gte('_creationTime', since),
      )
      .order('desc')
      .paginate(paginationOpts)
    const gone = new Set(
      result.page
        .map(({ userId }) => userId)
        .filter((userId) => !room.players.includes(userId)),
    )
    const names = new Map<Id<'users'>, string>()
    for (const userId of gone)
      names.set(userId, (await ctx.db.get('users', userId))?.name ?? 'Someone')
    return {
      ...result,
      page: result.page.map(({ _id, _creationTime, message, userId }) => ({
        _id,
        _creationTime,
        message,
        isMine: userId === readerId,
        movedOut: names.get(userId) ?? null,
      })),
    }
  },
})

export const unread = query({
  args: { after: v.number() },
  returns: v.object({
    count: v.number(),
    latest: v.union(
      v.null(),
      v.object({ message: v.string(), at: v.number() }),
    ),
  }),
  handler: async (ctx, { after }) => {
    const reader = await readerOf(ctx)
    if (!reader) return { count: 0, latest: null }
    const { userId: readerId, room, since } = reader
    const partnerId = room.players.find((userId) => userId !== readerId)
    if (!partnerId) return { count: 0, latest: null }
    const theirs = await ctx.db
      .query('messages')
      .withIndex('by_userId_and_roomId', (q) =>
        q
          .eq('userId', partnerId)
          .eq('roomId', room._id)
          .gt('_creationTime', Math.max(after, since)),
      )
      .order('desc')
      .take(MOST_UNREAD)
    const latest = theirs.at(0)
    return {
      count: theirs.length,
      latest: latest
        ? { message: latest.message, at: latest._creationTime }
        : null,
    }
  },
})

async function requireBreak(
  ctx: MutationCtx,
  userId: Id<'users'>,
  roomId: Id<'rooms'> | null,
) {
  const limits = roomId === null ? TOWN : PRIVATE
  const own = await ctx.db
    .query('messages')
    .withIndex('by_userId_and_roomId', (q) =>
      q.eq('userId', userId).eq('roomId', roomId),
    )
    .order('desc')
    .take(limits.most)
  const wait = waitSeconds(
    own.map(({ _creationTime }) => _creationTime),
    Date.now(),
    limits,
  )
  if (wait > 0)
    throw new ConvexError(`Slow down. You can write again in ${wait} s.`)
}

export const send = mutation({
  args: { message: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const checked = checkWords(args.message, PRIVATE.maxLength)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    await openRoom(ctx, user.householdId)
    const room = await roomOf(ctx, user.householdId)
    if (!room?.players.includes(user._id))
      throw new ConvexError('You do not live in a house yet.')
    if (room.players.length < 2)
      throw new ConvexError('Nobody else lives here yet.')
    await requireBreak(ctx, user._id, room._id)
    await ctx.db.insert('messages', {
      roomId: room._id,
      userId: user._id,
      message: checked.text,
    })
    return null
  },
})

const saidInTownValidator = v.object({
  _id: v.id('messages'),
  _creationTime: v.number(),
  message: v.string(),
  name: v.string(),
  isMine: v.boolean(),
})

const saidInTown =
  (readerId: string) =>
  ({
    _id,
    _creationTime,
    message,
    name,
    userId,
  }: Doc<'messages'>): Infer<typeof saidInTownValidator> => ({
    _id,
    _creationTime,
    message,
    name: name ?? 'Someone',
    isMine: userId === readerId,
  })

export const townPages = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(saidInTownValidator),
  handler: async (ctx, { paginationOpts }) => {
    const readerId = await getAuthUserId(ctx)
    if (!readerId) return { page: [], isDone: true, continueCursor: '' }
    const result = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) => q.eq('roomId', null))
      .order('desc')
      .paginate(paginationOpts)
    return { ...result, page: result.page.map(saidInTown(readerId)) }
  },
})

export const town = query({
  args: {},
  returns: v.array(saidInTownValidator),
  handler: async (ctx) => {
    const readerId = await getAuthUserId(ctx)
    if (!readerId) return []
    const newest = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) => q.eq('roomId', null))
      .order('desc')
      .take(TOWN_SHOWN)
    return newest.reverse().map(saidInTown(readerId))
  },
})

export const townLatest = query({
  args: {},
  returns: v.union(v.null(), v.number()),
  handler: async (ctx) => {
    const newest = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) => q.eq('roomId', null))
      .order('desc')
      .first()
    return newest?._creationTime ?? null
  },
})

export const sendToTown = mutation({
  args: { message: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const checked = checkText(args.message, TOWN.maxLength)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    await requireBreak(ctx, user._id, null)
    await ctx.db.insert('messages', {
      roomId: null,
      userId: user._id,
      name: user.name,
      message: checked.text,
    })
    return null
  },
})

export const clearRoom = internalMutation({
  args: { roomId: v.id('rooms') },
  returns: v.null(),
  handler: async (ctx, { roomId }) => {
    const messages = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) => q.eq('roomId', roomId))
      .take(BATCH)
    for (const { _id } of messages) await ctx.db.delete('messages', _id)
    if (messages.length === BATCH)
      await ctx.scheduler.runAfter(0, internal.messages.clearRoom, { roomId })
    return null
  },
})

export async function forgetMessages(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<boolean> {
  const messages = await ctx.db
    .query('messages')
    .withIndex('by_userId_and_roomId', (q) => q.eq('userId', userId))
    .take(BATCH)
  for (const { _id } of messages) await ctx.db.delete('messages', _id)
  return messages.length > 0
}
