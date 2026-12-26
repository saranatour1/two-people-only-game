import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { FLATS_PER_BUILDING } from './catalog'
import { getHousehold } from './household'
import type { Household } from './household'

type Home = Household
type Seen = Pick<Home, '_id'> &
  Partial<Pick<Home, 'building' | 'flat' | 'residents' | 'lit' | 'mat'>>
export type Door = Omit<Doc<'rooms'>, '_id' | '_creationTime'>

const doorOf = ({
  _id,
  building,
  flat,
  residents = [],
  lit,
  mat,
}: Seen): Door => ({
  householdId: _id,
  building,
  flat,
  players: residents,
  lit: lit ?? false,
  boxOnMat: mat !== undefined,
})

export const roomOf = async (ctx: QueryCtx, householdId: Id<'households'>) =>
  await ctx.db
    .query('rooms')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .unique()

const homesIn = async (ctx: QueryCtx, building: number) =>
  await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)

export async function doorTo(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<Door | null> {
  const room = await roomOf(ctx, householdId)
  if (room) return room
  const home = await getHousehold(ctx, householdId)
  return home && doorOf(home)
}

export async function doorsAround(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<{ mine: Door; doors: Array<Door> } | null> {
  const room = await roomOf(ctx, householdId)
  const home = room ? null : await getHousehold(ctx, householdId)
  const mine = room ?? (home && doorOf(home))
  if (!mine) return null
  const { building } = mine
  if (building === undefined) return { mine, doors: [] }
  const doors = room
    ? await ctx.db
        .query('rooms')
        .withIndex('by_building_and_flat', (q) => q.eq('building', building))
        .take(FLATS_PER_BUILDING)
    : (await homesIn(ctx, building)).map(doorOf)
  return { mine, doors }
}

async function storeRoom(ctx: MutationCtx, home: Seen): Promise<void> {
  const door = doorOf(home)
  const room = await roomOf(ctx, home._id)
  if (!room) {
    await ctx.db.insert('rooms', door)
    return
  }
  const isSame =
    room.building === door.building &&
    room.flat === door.flat &&
    room.players.join() === door.players.join() &&
    room.lit === door.lit &&
    room.boxOnMat === door.boxOnMat
  if (!isSame) await ctx.db.patch('rooms', room._id, door)
}

export async function syncRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  const home = await getHousehold(ctx, householdId)
  if (!home) return
  const before = await roomOf(ctx, householdId)
  if (home.building !== undefined && before?.building === undefined)
    for (const neighbour of await homesIn(ctx, home.building))
      await storeRoom(ctx, neighbour)
  await storeRoom(ctx, home)
}

export async function openRoom(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  if (!(await roomOf(ctx, householdId))) await syncRoom(ctx, householdId)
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
