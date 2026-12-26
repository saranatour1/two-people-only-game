import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { FLATS_PER_BUILDING } from './catalog'
import { getHousehold, roomOf } from './household'
import type { HomePart, Household } from './household'

type Room = Omit<Doc<'rooms'>, '_id' | '_creationTime' | 'householdId'>

const MOST_LIT = 100

export const roomsIn = async (ctx: QueryCtx, building: number) =>
  await ctx.db
    .query('rooms')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)

export async function roomsAround(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<Array<Doc<'rooms'>>> {
  const { building } = (await roomOf(ctx, householdId)) ?? {}
  return building === undefined ? [] : await roomsIn(ctx, building)
}

export async function neighbourAt<Read extends HomePart = never>(
  ctx: QueryCtx,
  { _id }: Pick<Household, '_id'>,
  flat: number,
  ...parts: Array<Read>
): Promise<Household<Read> | null> {
  const { building } = (await roomOf(ctx, _id)) ?? {}
  if (building === undefined) return null
  const found = await ctx.db
    .query('rooms')
    .withIndex('by_building_and_flat', (q) =>
      q.eq('building', building).eq('flat', flat),
    )
    .first()
  return found && found.householdId !== _id
    ? await getHousehold(ctx, found.householdId, ...parts)
    : null
}

export const litRooms = async (ctx: QueryCtx) =>
  await ctx.db
    .query('rooms')
    .withIndex('by_lit', (q) => q.eq('lit', true))
    .take(MOST_LIT)

export async function patchRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: Partial<Room>,
): Promise<void> {
  const room = await roomOf(ctx, householdId)
  if (!room) return
  const isSame = Object.entries(change).every(
    ([name, value]) => room[name as keyof Room] === value,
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
