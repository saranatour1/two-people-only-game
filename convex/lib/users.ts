import {
  getManyFrom,
  getManyVia,
  getOneFrom,
} from 'convex-helpers/server/relationships'
import type { Infer } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { shiftValidator } from '../schema'
import { backUp, isSame, restore } from './backups'
import { MAX_PLAYERS } from './catalog'
import { blobLook } from './look'
import type { Look } from './look'
import { seenFromAfar } from './coordinates'
import type { Spotted } from './coordinates'
import { select } from './select'
import { onlineOf } from './online'

export type Keeps = NonNullable<Doc<'users'>['keeps']>
export type Shift = Infer<typeof shiftValidator>
export type User = Pick<Doc<'users'>, '_id' | '_creationTime' | 'name'> & {
  householdId?: Id<'households'>
}
export type Player = User & { online: boolean; shift?: Shift }

const residentRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'residents', 'by_userId', userId)

const lookRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'looks', 'by_userId', userId)

const shiftRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'shifts', 'by_userId', userId)

const backupRows = (ctx: QueryCtx, userId: Id<'users'>) =>
  getManyFrom(ctx.db, 'backups', 'by_userId', userId)

const withoutOldFields = (user: Doc<'users'>): User =>
  select(user, ['_id', '_creationTime', 'name'])

function lookIn(row: Doc<'looks'>): Look {
  const { _id, _creationTime, userId, ...look } = row
  return look
}

const shiftIn = (row: Doc<'shifts'>): Shift => ({
  name: row.jobName,
  pay: row.pay,
  gross: row.payBeforeTax,
  endsAt: row.endsAt,
  answered: row.answeredNumber,
})

const asShiftRow = (userId: Id<'users'>, shift: Shift) => ({
  userId,
  jobName: shift.name,
  pay: shift.pay,
  payBeforeTax: shift.gross,
  endsAt: shift.endsAt,
  answeredNumber: shift.answered,
})

export async function homeIdOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Id<'households'> | undefined> {
  const row = await residentRow(ctx, userId)
  return row?.householdId ?? (await ctx.db.get('users', userId))?.householdId
}

export async function userOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<User | null> {
  const user = await ctx.db.get('users', userId)
  if (!user) return null
  const householdId =
    (await residentRow(ctx, userId))?.householdId ?? user.householdId
  return { ...withoutOldFields(user), householdId }
}

export async function messagesVisibleFrom(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<number> {
  const row = await residentRow(ctx, userId)
  if (row) return row.messagesVisibleFrom ?? row._creationTime
  return (await ctx.db.get('users', userId))?.movedInAt ?? 0
}

export async function usersIn(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<Array<User>> {
  const residents = await getManyVia(
    ctx.db,
    'residents',
    'userId',
    'by_householdId',
    householdId,
  )
  const notCopied =
    residents.length < MAX_PLAYERS
      ? await getManyFrom(ctx.db, 'users', 'by_householdId', householdId)
      : []
  const users = [...residents, ...notCopied].filter((user) => user !== null)
  return [...new Map(users.map((user) => [user._id, user])).values()]
    .sort((one, other) => one._creationTime - other._creationTime)
    .map((user) => ({ ...withoutOldFields(user), householdId }))
}

export async function shiftOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Shift | undefined> {
  const row = await shiftRow(ctx, userId)
  return row ? shiftIn(row) : (await ctx.db.get('users', userId))?.shift
}

export const withShift = async <One extends User>(
  ctx: QueryCtx,
  user: One,
) => ({
  ...user,
  shift: await shiftOf(ctx, user._id),
})

export const isOnline = async (
  ctx: QueryCtx,
  { _id: userId, householdId }: User,
): Promise<boolean> =>
  householdId !== undefined &&
  (await onlineOf(ctx, { userId, householdId })) !== null

const asPlayer = async (ctx: QueryCtx, user: User): Promise<Player> => ({
  ...(await withShift(ctx, user)),
  online: await isOnline(ctx, user),
})

export async function playerOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Player | null> {
  const user = await userOf(ctx, userId)
  return user && (await asPlayer(ctx, user))
}

export const playersIn = async (
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<Array<Player>> =>
  await Promise.all(
    (await usersIn(ctx, householdId)).map((user) => asPlayer(ctx, user)),
  )

export async function lookOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Look | null> {
  const row = await lookRow(ctx, userId)
  return row ? lookIn(row) : blobLook((await ctx.db.get('users', userId))?.look)
}

export async function keptBy(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Keeps | undefined> {
  const rows = await backupRows(ctx, userId)
  if (rows.length === 0) return (await ctx.db.get('users', userId))?.keeps
  return restore(rows) as Keeps
}

export async function settleIn(
  ctx: MutationCtx,
  userId: Id<'users'>,
  householdId: Id<'households'>,
): Promise<void> {
  await removeResident(ctx, userId)
  await ctx.db.insert('residents', { userId, householdId })
  await ctx.db.patch('users', userId, { householdId, movedInAt: Date.now() })
}

export async function removeResident(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await residentRow(ctx, userId)
  if (row) await ctx.db.delete('residents', row._id)
  await ctx.db.patch('users', userId, {
    householdId: undefined,
    movedInAt: undefined,
  })
}

export async function storeLook(
  ctx: MutationCtx,
  userId: Id<'users'>,
  look: Look,
): Promise<void> {
  const row = await lookRow(ctx, userId)
  if (row) await ctx.db.replace('looks', row._id, { ...look, userId })
  else await ctx.db.insert('looks', { ...look, userId })
  await ctx.db.patch('users', userId, { look })
}

export async function storeShift(
  ctx: MutationCtx,
  userId: Id<'users'>,
  shift: Shift | undefined,
): Promise<void> {
  const row = await shiftRow(ctx, userId)
  if (row && shift)
    await ctx.db.replace('shifts', row._id, asShiftRow(userId, shift))
  else if (row) await ctx.db.delete('shifts', row._id)
  else if (shift) await ctx.db.insert('shifts', asShiftRow(userId, shift))
  await ctx.db.patch('users', userId, { shift })
}

export async function storeBackup(
  ctx: MutationCtx,
  userId: Id<'users'>,
  keeps: Keeps | undefined,
): Promise<void> {
  for (const { _id } of await backupRows(ctx, userId))
    await ctx.db.delete('backups', _id)
  for (const row of backUp(keeps ?? {}))
    await ctx.db.insert('backups', { userId, ...row })
  await ctx.db.patch('users', userId, { keeps })
}

export async function forgetUser(
  ctx: MutationCtx,
  { _id: userId, name }: User,
): Promise<void> {
  const look = await lookRow(ctx, userId)
  if (look) await ctx.db.delete('looks', look._id)
  await storeShift(ctx, userId, undefined)
  await storeBackup(ctx, userId, undefined)
  await removeResident(ctx, userId)
  await ctx.db.replace('users', userId, { name })
}

export async function copyUser(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<void> {
  if (await isUserCopied(ctx, user)) return
  const { _id: userId, householdId, movedInAt = 0, shift, keeps } = user
  const resident = await residentRow(ctx, userId)
  if (resident?.householdId !== householdId) {
    if (resident) await ctx.db.delete('residents', resident._id)
    if (householdId)
      await ctx.db.insert('residents', {
        userId,
        householdId,
        messagesVisibleFrom: movedInAt,
      })
  }
  const look = blobLook(user.look)
  if (look) await storeLook(ctx, userId, look)
  await storeShift(ctx, userId, shift)
  await storeBackup(ctx, userId, keeps)
}

export async function isUserCopied(
  ctx: QueryCtx,
  { _id: userId, householdId, look, shift, keeps }: Doc<'users'>,
): Promise<boolean> {
  const resident = await residentRow(ctx, userId)
  const newLook = await lookRow(ctx, userId)
  const newShift = await shiftRow(ctx, userId)
  return (
    resident?.householdId === householdId &&
    isSame(newLook && lookIn(newLook), blobLook(look)) &&
    isSame(newShift && shiftIn(newShift), shift) &&
    isSame(restore(await backupRows(ctx, userId)), keeps)
  )
}

export async function playerWithSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<(Player & Spotted) | null> {
  const player = await playerOf(ctx, userId)
  return player && (await seenFromAfar(ctx, [player]))[0]
}
