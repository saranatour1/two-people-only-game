import type { Infer } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { Activity } from './activities'
import type { goingValidator, spotValidator } from './spot'
import { goingFrom, speedsFrom } from './speed'
import { doorTo, doorsAround } from './rooms'

export type Spot = Infer<typeof spotValidator>
export type Going = Infer<typeof goingValidator>
export type Spotted = { _id: Id<'users'>; spot?: Spot }
export type Step = { spot: Spot; going: Going | null }
type Coordinates = Doc<'coordinates'>
type WideRow = Extract<Coordinates, { carrying: unknown }>
type StandsAt = Pick<WideRow, 'userId' | 'place' | 'x' | 'z' | 'turn'>
type PlayerRow = Extract<Coordinates, { thing: unknown }> & StandsAt
type StoredStep = {
  row: StandsAt & Pick<Coordinates, '_id'>
  speeds: Array<Doc<'levels'>>
  hands: Doc<'items'> | null
  gesture: Activity<'gesture'> | null
}

const SLOWEST_SPEED_STORED = 0.04

const isWide = (row: Coordinates): row is WideRow => 'carrying' in row

export const coordinatesRow = async (ctx: QueryCtx, userId: Id<'users'>) =>
  (await ctx.db
    .query('coordinates')
    .withIndex('by_userId_and_place', (q) =>
      q.eq('userId', userId).gt('place', undefined),
    )
    .unique()) as WideRow | PlayerRow | null

const speedsOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('levels')
    .withIndex('by_userId_and_name', (q) =>
      q.eq('userId', userId).gte('name', 'speed').lt('name', 'speed/'),
    )
    .collect()

const handsOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('items')
    .withIndex('by_userId_and_place', (q) =>
      q.eq('userId', userId).eq('place', 'hands'),
    )
    .unique()

const gestureOf = async (ctx: QueryCtx, userId: Id<'users'>) =>
  (await ctx.db
    .query('activities')
    .withIndex('by_userId_and_kind', (q) =>
      q.eq('userId', userId).eq('kind', 'gesture'),
    )
    .unique()) as Activity<'gesture'> | null

async function storedStepOf(
  ctx: QueryCtx,
  row: WideRow | PlayerRow,
): Promise<StoredStep> {
  const { userId } = row
  const [speeds, hands, gesture] = await Promise.all([
    speedsOf(ctx, userId),
    handsOf(ctx, userId),
    gestureOf(ctx, userId),
  ])
  return { row, speeds, hands, gesture }
}

function wideStep(row: WideRow): Step {
  const { place, x, z, turn, carrying, gesture, gestureCount = 0 } = row
  const { measuredAt, speedX = 0, speedZ = 0, turnSpeed = 0 } = row
  return {
    spot: {
      ...{ place, x, z, turn, carrying },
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

async function asStep(
  ctx: QueryCtx,
  found: WideRow | PlayerRow,
): Promise<Step> {
  if (isWide(found)) return wideStep(found)
  const { row, speeds, hands, gesture } = await storedStepOf(ctx, found)
  const { place, x, z, turn } = row
  return {
    spot: {
      ...{ place, x, z, turn, carrying: hands?.itemId ?? null },
      ...(gesture && {
        gesture: { id: gesture.name, count: gesture.startedAt },
      }),
    },
    going: goingFrom(turn, speeds),
  }
}

export async function stepOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Step | null> {
  const row = await coordinatesRow(ctx, userId)
  return row && (await asStep(ctx, row))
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
    internal.steps.spots,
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
  const { place, x, z, turn } = spot
  const rowId = await ctx.db.insert('coordinates', {
    ...{ userId, thing: 'player', place, x, z, turn },
  })
  const row = { _id: rowId, userId, place, x, z, turn }
  await storeRest(ctx, { row, speeds: [], hands: null, gesture: null }, spot)
  if (going) await storeSpeeds(ctx, userId, [], turn, going)
}

async function storeSpeeds(
  ctx: MutationCtx,
  userId: Id<'users'>,
  stored: ReadonlyArray<Doc<'levels'>>,
  turn: number,
  { at, ...way }: Going,
): Promise<void> {
  await Promise.all(
    speedsFrom(turn, { at, ...way }).map(async ({ name, amount }) => {
      const row = stored.find((one) => one.name === name)
      const isAlways = name === 'speed'
      const value =
        isAlways || Math.abs(amount) >= SLOWEST_SPEED_STORED ? amount : 0
      const measuredAt = isAlways ? at : undefined
      if (row && (isAlways || row.amount !== value))
        await ctx.db.patch('levels', row._id, { amount: value, measuredAt })
      if (!row && (isAlways || value))
        await ctx.db.insert('levels', {
          ...{ userId, name, amount: value, measuredAt },
        })
    }),
  )
}

async function storeHands(
  ctx: MutationCtx,
  userId: Id<'users'>,
  hands: Doc<'items'> | null,
  itemId: string | null,
): Promise<void> {
  if ((hands?.itemId ?? null) === itemId) return
  if (hands && itemId === null) await ctx.db.delete('items', hands._id)
  else if (hands) await ctx.db.patch('items', hands._id, { itemId: itemId! })
  else await ctx.db.insert('items', { userId, place: 'hands', itemId: itemId! })
}

async function storeRest(
  ctx: MutationCtx,
  { row: { userId }, hands, gesture }: StoredStep,
  spot: Spot,
): Promise<void> {
  await storeHands(ctx, userId, hands, spot.carrying)
  const { id: name, count: startedAt } = spot.gesture ?? {}
  if (gesture?.name === name && gesture?.startedAt === startedAt) return
  if (name === undefined || startedAt === undefined) {
    if (gesture) await ctx.db.delete('activities', gesture._id)
  } else if (gesture)
    await ctx.db.patch('activities', gesture._id, { name, startedAt })
  else
    await ctx.db.insert('activities', {
      ...{ userId, kind: 'gesture', name, startedAt },
    })
}

export async function updateStoredStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Going | null,
): Promise<boolean> {
  const found = await coordinatesRow(ctx, userId)
  if (!found) return false
  const stored = await storedStepOf(ctx, found)
  const { place, x, z, turn } = spot
  await Promise.all(
    [
      ctx.db.replace('coordinates', found._id, {
        ...{ userId, thing: 'player', place, x, z, turn },
      }),
      storeRest(ctx, stored, spot),
      going
        ? storeSpeeds(ctx, userId, stored.speeds, turn, going)
        : stored.speeds.map(({ _id }) => ctx.db.delete('levels', _id)),
    ].flat(),
  )
  return true
}

export async function carry(
  ctx: MutationCtx,
  userId: Id<'users'>,
  itemId: string,
): Promise<void> {
  const row = await coordinatesRow(ctx, userId)
  if (!row) return
  if (isWide(row))
    await ctx.db.patch('coordinates', row._id, { carrying: itemId })
  else await storeHands(ctx, userId, await handsOf(ctx, userId), itemId)
}

export async function narrowStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await coordinatesRow(ctx, userId)
  if (!row || !isWide(row)) return
  const { spot, going } = wideStep(row)
  await updateStoredStep(ctx, userId, spot, going)
}

export async function widenStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await coordinatesRow(ctx, userId)
  if (!row || isWide(row)) return
  const { spot, going } = await asStep(ctx, row)
  const { gesture, ...standsAt } = spot
  await forgetSpot(ctx, userId)
  await ctx.db.insert('coordinates', {
    userId,
    ...standsAt,
    gesture: gesture?.id,
    gestureCount: gesture?.count,
    measuredAt: going?.at,
    speedX: going?.x,
    speedZ: going?.z,
    turnSpeed: going?.turn,
  })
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
        return (
          row && {
            userId,
            ...(await asStep(ctx, row as WideRow | PlayerRow)),
          }
        )
      }),
    ),
  )
  return found.filter((step) => step !== null)
}

export async function forgetSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const found = await coordinatesRow(ctx, userId)
  if (!found) return
  const { speeds, hands, gesture } = await storedStepOf(ctx, found)
  await ctx.db.delete('coordinates', found._id)
  for (const { _id } of speeds) await ctx.db.delete('levels', _id)
  if (hands) await ctx.db.delete('items', hands._id)
  if (gesture) await ctx.db.delete('activities', gesture._id)
}
