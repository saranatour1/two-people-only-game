import { getOneFrom } from 'convex-helpers/server/relationships'
import type { Infer } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { goingValidator, spotValidator } from '../schema'
import { moveOldPresence, oldStepAt, oldStepOf } from './oldPresence'
import { doorTo, doorsAround } from './rooms'

export type Spot = Infer<typeof spotValidator>
export type Going = Infer<typeof goingValidator>
export type Spotted = { _id: Id<'users'>; spot?: Spot }
export type Step = { spot: Spot; going: Going | null }
type Coordinates = Omit<Doc<'coordinates'>, '_id' | '_creationTime'>

export const coordinatesRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'coordinates', 'by_userId_and_place', userId, 'userId')

export const asRow = (
  userId: Id<'users'>,
  { place, x, z, turn, carrying, gesture }: Spot,
  going: Going | null | undefined,
): Coordinates => ({
  userId,
  place,
  x,
  z,
  turn,
  carrying,
  gesture: gesture?.id,
  gestureCount: gesture?.count,
  measuredAt: going?.at,
  speedX: going?.x,
  speedZ: going?.z,
  turnSpeed: going?.turn,
})

const asStep = (row: Coordinates): Step => {
  const { place, x, z, turn, carrying, gesture, gestureCount = 0 } = row
  const { measuredAt, speedX = 0, speedZ = 0, turnSpeed = 0 } = row
  return {
    spot: {
      place,
      x,
      z,
      turn,
      carrying,
      ...(gesture !== undefined && {
        gesture: { id: gesture, count: gestureCount },
      }),
    },
    going:
      measuredAt === undefined
        ? null
        : { at: measuredAt, x: speedX, z: speedZ, turn: turnSpeed },
  }
}

export async function stepOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Step | null> {
  const row = await coordinatesRow(ctx, userId)
  return row ? asStep(row) : await oldStepOf(ctx, userId)
}

export async function partnerStepOf(
  ctx: QueryCtx,
  me: Id<'users'>,
  householdId: Id<'households'> | undefined,
) {
  const door = householdId && (await doorTo(ctx, householdId))
  const partnerId = door && door.players.find((userId) => userId !== me)
  return partnerId
    ? { userId: partnerId, step: await stepOf(ctx, partnerId) }
    : null
}

export const withSpot = async <One extends { _id: Id<'users'> }>(
  ctx: MutationCtx,
  user: One,
): Promise<One & Spotted> => ({
  ...user,
  spot: (await stepOf(ctx, user._id))?.spot,
})

export async function seenFromAfar<One extends { _id: Id<'users'> }>(
  ctx: MutationCtx,
  users: Array<One>,
): Promise<Array<One & Spotted>> {
  const spots: Array<Spot | null> = await ctx.runQuery(
    internal.presence.spots,
    { userIds: users.map(({ _id }) => _id) },
    { useStaleSnapshot: true },
  )
  return users.map((user, at) => ({ ...user, spot: spots[at] ?? undefined }))
}

export async function storeStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Going | null,
): Promise<void> {
  if (await updateStoredStep(ctx, userId, spot, going)) return
  await moveOldPresence(ctx, userId)
  if (await updateStoredStep(ctx, userId, spot, going)) return
  await ctx.db.insert('coordinates', asRow(userId, spot, going))
}

export async function updateStoredStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Going | null,
): Promise<boolean> {
  const row = await coordinatesRow(ctx, userId)
  if (!row) return false
  await ctx.db.patch('coordinates', row._id, asRow(userId, spot, going))
  return true
}

export async function carry(
  ctx: MutationCtx,
  userId: Id<'users'>,
  itemId: string,
): Promise<void> {
  const step = await stepOf(ctx, userId)
  if (step)
    await storeStep(ctx, userId, { ...step.spot, carrying: itemId }, step.going)
}

export async function neighboursIn(
  ctx: QueryCtx,
  mine: Id<'households'>,
  places: ReadonlyArray<Spot['place']>,
) {
  const { doors = [] } = (await doorsAround(ctx, mine)) ?? {}
  const neighbours = doors
    .filter(({ householdId, lit }) => lit && householdId !== mine)
    .flatMap(({ players }) => players)
  const found = await Promise.all(
    neighbours.flatMap((userId) =>
      places.map(async (place) => {
        const row = await ctx.db
          .query('coordinates')
          .withIndex('by_userId_and_place', (q) =>
            q.eq('userId', userId).eq('place', place),
          )
          .unique()
        const step = row ? asStep(row) : await oldStepAt(ctx, userId, place)
        return step && { userId, ...step }
      }),
    ),
  )
  return found.filter((step) => step !== null)
}

export async function forgetSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  await moveOldPresence(ctx, userId)
  const row = await coordinatesRow(ctx, userId)
  if (row) await ctx.db.delete('coordinates', row._id)
}
