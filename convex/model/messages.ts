import { getAuthUserId } from '@convex-dev/auth/server'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { requireUser } from '../lib/access'
import { internalMutation, mutation, query } from '../lib/functions'
import { checkText } from '../lib/forum'
import { PRIVATE, TOWN, waitSeconds } from '../lib/messages'
import { residentsIn } from '../lib/household'
import { openRoom, roomOf } from '../lib/rooms'
import { checkWords } from '../lib/words'
import { select } from '../lib/select'
import { messagesVisibleFrom, userOf } from '../lib/users'

const BATCH = 200
const MOST_UNREAD = 50
const TOWN_SHOWN = 50

async function readerOf(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  const room = user?.householdId && (await roomOf(ctx, user.householdId))
  if (!user || !room) return null
  return {
    userId: user._id,
    room,
    residents: await residentsIn(ctx, room.householdId),
    since: await messagesVisibleFrom(ctx, user._id),
  }
}

const list = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const reader = await readerOf(ctx)
    if (!reader) return { page: [], isDone: true, continueCursor: '' }
    const { userId: readerId, room, residents, since } = reader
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
        .filter((id) => residents.every(({ userId }) => userId !== id)),
    )
    const names = new Map<Id<'users'>, string>()
    for (const userId of gone)
      names.set(userId, (await ctx.db.get('users', userId))?.name ?? 'Someone')
    return {
      ...result,
      page: result.page.map((row) => ({
        ...select(row, ['_id', '_creationTime', 'message']),
        isMine: row.userId === readerId,
        movedOut: names.get(row.userId) ?? null,
      })),
    }
  },
})

const unread = query({
  args: { after: v.number() },
  handler: async (ctx, { after }) => {
    const reader = await readerOf(ctx)
    if (!reader) return { count: 0, latest: null }
    const { userId: readerId, room, residents, since } = reader
    const partner = residents.find(({ userId }) => userId !== readerId)
    if (!partner) return { count: 0, latest: null }
    const theirs = await ctx.db
      .query('messages')
      .withIndex('by_userId_and_roomId', (q) =>
        q
          .eq('userId', partner.userId)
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

const send = mutation({
  args: { message: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!user.householdId)
      throw new ConvexError('You do not live in a house yet.')
    const checked = checkWords(args.message, PRIVATE.maxLength)
    if ('problem' in checked) throw new ConvexError(checked.problem)
    await openRoom(ctx, user.householdId)
    const room = await roomOf(ctx, user.householdId)
    if (!room) throw new ConvexError('You do not live in a house yet.')
    if ((await residentsIn(ctx, user.householdId)).length < 2)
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

const saidInTown = (readerId: string) => (row: Doc<'messages'>) => ({
  ...select(row, ['_id', '_creationTime', 'message']),
  name: row.name ?? 'Someone',
  isMine: row.userId === readerId,
})

const townPages = query({
  args: { paginationOpts: paginationOptsValidator },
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

const town = query({
  args: {},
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

const townLatest = query({
  args: {},
  handler: async (ctx) => {
    const newest = await ctx.db
      .query('messages')
      .withIndex('by_roomId', (q) => q.eq('roomId', null))
      .order('desc')
      .first()
    return newest?._creationTime ?? null
  },
})

const sendToTown = mutation({
  args: { message: v.string() },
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
      await ctx.scheduler.runAfter(0, internal.model.messages.clearRoom, {
        roomId,
      })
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

export const messagesApi = {
  list,
  unread,
  send,
  townPages,
  town,
  townLatest,
  sendToTown,
}
