import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { FLATS_PER_BUILDING } from './catalog'
import { getHousehold, roomOf, roomOrOld } from './household'
import type { HomePart, Household, Room } from './household'

const MOST_LIT = 100

async function oldRoomsIn(
  ctx: QueryCtx,
  building: number,
): Promise<Array<Room>> {
  const homes = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)
  return await Promise.all(homes.map(({ _id }) => oldRoomOf(ctx, _id)))
}

async function oldRoomOf(ctx: QueryCtx, householdId: Id<'households'>) {
  const home = await getHousehold(ctx, householdId, 'mat')
  const room = await roomOrOld(ctx, householdId)
  return { ...room, boxOnMat: home?.mat !== undefined }
}

export async function roomsIn(
  ctx: QueryCtx,
  building: number,
): Promise<Array<Room>> {
  const rooms = await ctx.db
    .query('rooms')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)
  return rooms.length > 0 ? rooms : await oldRoomsIn(ctx, building)
}

export async function roomsAround(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<Array<Room>> {
  const { building } = await roomOrOld(ctx, householdId)
  return building === undefined ? [] : await roomsIn(ctx, building)
}

export async function neighbourAt<Read extends HomePart = never>(
  ctx: QueryCtx,
  { _id }: Pick<Household, '_id'>,
  flat: number,
  ...parts: Array<Read>
): Promise<Household<Read> | null> {
  const { building } = await roomOrOld(ctx, _id)
  if (building === undefined) return null
  const room = await ctx.db
    .query('rooms')
    .withIndex('by_building_and_flat', (q) =>
      q.eq('building', building).eq('flat', flat),
    )
    .first()
  const found =
    room ?? (await roomsIn(ctx, building)).find((one) => one.flat === flat)
  return found && found.householdId !== _id
    ? await getHousehold(ctx, found.householdId, ...parts)
    : null
}

export const litRooms = async (ctx: QueryCtx) =>
  await ctx.db
    .query('rooms')
    .withIndex('by_lit', (q) => q.eq('lit', true))
    .take(MOST_LIT)

async function storeRooms(
  ctx: MutationCtx,
  rooms: ReadonlyArray<Room>,
): Promise<void> {
  for (const room of rooms)
    if (!(await roomOf(ctx, room.householdId)))
      await ctx.db.insert('rooms', room)
}

export const openRoomsIn = async (ctx: MutationCtx, building: number) =>
  await storeRooms(ctx, await oldRoomsIn(ctx, building))

export async function openRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
) {
  const room = await roomOf(ctx, householdId)
  if (room || !(await getHousehold(ctx, householdId))) return room
  const { building } = await roomOrOld(ctx, householdId)
  if (building === undefined)
    await storeRooms(ctx, [await oldRoomOf(ctx, householdId)])
  else await openRoomsIn(ctx, building)
  return await roomOf(ctx, householdId)
}

export async function patchRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: Partial<Omit<Room, 'householdId'>>,
): Promise<void> {
  const room = await openRoom(ctx, householdId)
  if (!room) return
  const isSame = Object.entries(change).every(
    ([name, value]) => room[name as keyof typeof change] === value,
  )
  if (!isSame) await ctx.db.patch('rooms', room._id, change)
}

export async function deleteRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  const room = await roomOf(ctx, householdId)
  if (!room) return
  await ctx.db.delete('rooms', room._id)
  await ctx.scheduler.runAfter(0, internal.model.messages.clearRoom, {
    roomId: room._id,
  })
}
