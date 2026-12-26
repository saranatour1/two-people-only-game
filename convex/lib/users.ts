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
import { blobLook } from './look'
import type { Look } from './look'
import { isOnline, seenFromAfar } from './sessions'
import type { Spotted } from './sessions'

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

const nameOnly = ({ _id, _creationTime, name }: Doc<'users'>): User => ({
  _id,
  _creationTime,
  name,
})

function plain<Row extends Doc<'looks'> | Doc<'shifts'>>(row: Row) {
  const { _id, _creationTime, userId, ...values } = row
  return values
}

export async function userOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<User | null> {
  const user = await ctx.db.get('users', userId)
  if (!user) return null
  const householdId =
    (await residentRow(ctx, userId))?.householdId ?? user.householdId
  return { ...nameOnly(user), householdId }
}

export async function chatFrom(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<number> {
  const row = await residentRow(ctx, userId)
  if (row) return row.chatFrom ?? row._creationTime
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
  const notCopied = await getManyFrom(
    ctx.db,
    'users',
    'by_householdId',
    householdId,
  )
  const users = [...residents, ...notCopied].filter((user) => user !== null)
  return [...new Map(users.map((user) => [user._id, user])).values()]
    .sort((one, other) => one._creationTime - other._creationTime)
    .map((user) => ({ ...nameOnly(user), householdId }))
}

export async function shiftOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Shift | undefined> {
  const row = await shiftRow(ctx, userId)
  return row ? plain(row) : (await ctx.db.get('users', userId))?.shift
}

export const withShift = async <One extends User>(
  ctx: QueryCtx,
  user: One,
) => ({
  ...user,
  shift: await shiftOf(ctx, user._id),
})

const asPlayer = async (ctx: QueryCtx, user: User): Promise<Player> => ({
  ...(await withShift(ctx, user)),
  online: await isOnline(ctx, user._id),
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
  return row ? plain(row) : blobLook((await ctx.db.get('users', userId))?.look)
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
    await ctx.db.replace('shifts', row._id, { ...shift, userId })
  else if (row) await ctx.db.delete('shifts', row._id)
  else if (shift) await ctx.db.insert('shifts', { ...shift, userId })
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
  const { _id: userId, householdId, movedInAt = 0, shift, keeps } = user
  if (householdId && !(await residentRow(ctx, userId)))
    await ctx.db.insert('residents', {
      userId,
      householdId,
      chatFrom: movedInAt,
    })
  const look = blobLook(user.look)
  if (look && !(await lookRow(ctx, userId)))
    await ctx.db.insert('looks', { ...look, userId })
  if (shift && !(await shiftRow(ctx, userId)))
    await ctx.db.insert('shifts', { ...shift, userId })
  if (keeps && (await backupRows(ctx, userId)).length === 0)
    for (const row of backUp(keeps))
      await ctx.db.insert('backups', { userId, ...row })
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
    isSame(newLook && plain(newLook), blobLook(look)) &&
    isSame(newShift && plain(newShift), shift) &&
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
