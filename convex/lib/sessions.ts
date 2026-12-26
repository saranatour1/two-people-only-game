import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import type { Infer } from 'convex/values'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import type { goingValidator, spotValidator } from '../schema'
import { doorTo, doorsAround } from './rooms'

type Presence = Pick<Doc<'sessions'>, 'seenUntil' | 'looksAt'>
type Session = Omit<Doc<'sessions'>, '_id' | '_creationTime' | 'userId'>
export type Spot = Infer<typeof spotValidator>
export type Going = Infer<typeof goingValidator>
export type Spotted = { _id: Id<'users'>; spot?: Spot }
type Step = { spot: Spot; going: Going | null }
type Coordinates = Omit<Doc<'coordinates'>, '_id' | '_creationTime'>

const sessionRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'sessions', 'by_userId_and_place', userId, 'userId')

const coordinatesRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'coordinates', 'by_userId_and_place', userId, 'userId')

const whereaboutsRows = (ctx: QueryCtx, userId: Id<'users'>) =>
  getManyFrom(ctx.db, 'whereabouts', 'by_userId_and_place', userId, 'userId')

const asRow = (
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

async function beforeSessions(ctx: QueryCtx, userId: Id<'users'>) {
  const rows = await whereaboutsRows(ctx, userId)
  const place = rows.find(({ spot }) => spot)
  const visit = rows.find(({ spot }) => !spot)
  const user = await ctx.db.get('users', userId)
  return {
    spot: place?.spot ?? user?.spot,
    going: place?.going,
    seenUntil: visit?.seenUntil ?? place?.seenUntil ?? user?.seenUntil,
    looksAt: visit?.looksAt,
  }
}

export async function presenceOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Presence> {
  const { seenUntil, looksAt } =
    (await sessionRow(ctx, userId)) ?? (await beforeSessions(ctx, userId))
  return { seenUntil, looksAt }
}

export async function isOnline(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<boolean> {
  const online = (await sessionRow(ctx, userId))?.online
  return online ?? (await ctx.db.get('users', userId))?.online ?? false
}

export async function stepOf(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Step | null> {
  const row = await coordinatesRow(ctx, userId)
  if (row) return asStep(row)
  const { spot, going = null } =
    (await sessionRow(ctx, userId)) ?? (await beforeSessions(ctx, userId))
  return spot ? { spot, going } : null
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

export async function storeSession(
  ctx: MutationCtx,
  userId: Id<'users'>,
  change: Partial<Session>,
): Promise<void> {
  const row = await sessionRow(ctx, userId)
  if (row) await ctx.db.patch('sessions', row._id, change)
  else
    await ctx.db.insert('sessions', {
      ...(await beforeSessions(ctx, userId)),
      ...change,
      userId,
    })
}

export async function setOnline(
  ctx: MutationCtx,
  userId: Id<'users'>,
  online: boolean,
): Promise<void> {
  await storeSession(ctx, userId, { online })
  await ctx.db.patch('users', userId, { online })
}

async function forgetOldSpot(ctx: MutationCtx, userId: Id<'users'>) {
  const session = await sessionRow(ctx, userId)
  if (!session || session.spot || session.going)
    await storeSession(ctx, userId, { spot: undefined, going: undefined })
}

export async function storeStep(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Going | null,
): Promise<void> {
  if (await updateStoredStep(ctx, userId, spot, going)) return
  await forgetOldSpot(ctx, userId)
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

export async function extendVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
  seenUntil: number,
): Promise<boolean> {
  const row = await sessionRow(ctx, userId)
  if (!row || (row.seenUntil ?? 0) <= Date.now()) return false
  if (!(await getOneFrom(ctx.db, 'residents', 'by_userId', userId)))
    return false
  await ctx.db.patch('sessions', row._id, { seenUntil })
  return true
}

export const noteNextLook = (
  ctx: MutationCtx,
  userId: Id<'users'>,
  looksAt: number,
) => storeSession(ctx, userId, { looksAt })

export const looksLater = (looksAt: number | undefined): looksAt is number =>
  looksAt !== undefined && looksAt > Date.now()

export async function endVisitEarlier(
  ctx: MutationCtx,
  userId: Id<'users'>,
  endsAt: number,
): Promise<boolean> {
  const { seenUntil = 0, looksAt } = await presenceOf(ctx, userId)
  if (seenUntil <= Math.max(endsAt, Date.now())) return false
  await storeSession(ctx, userId, { seenUntil: endsAt })
  return !looksLater(looksAt) || looksAt > endsAt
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
        if (row) return { userId, ...asStep(row) }
        const old = await ctx.db
          .query('sessions')
          .withIndex('by_userId_and_place', (q) =>
            q.eq('userId', userId).eq('spot.place', place),
          )
          .unique()
        return old?.spot
          ? { userId, spot: old.spot, going: old.going ?? null }
          : null
      }),
    ),
  )
  return found.filter((step) => step !== null)
}

export async function forgetSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await coordinatesRow(ctx, userId)
  if (row) await ctx.db.delete('coordinates', row._id)
  await forgetOldSpot(ctx, userId)
}

export async function forgetSession(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const coordinates = await coordinatesRow(ctx, userId)
  if (coordinates) await ctx.db.delete('coordinates', coordinates._id)
  const session = await sessionRow(ctx, userId)
  if (session) await ctx.db.delete('sessions', session._id)
  for (const old of await whereaboutsRows(ctx, userId))
    await ctx.db.delete('whereabouts', old._id)
}

export async function copySession(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<void> {
  if (await isSessionCopied(ctx, user)) return
  const { _id: userId, online = false } = user
  const session = await sessionRow(ctx, userId)
  const step = session?.spot
    ? { spot: session.spot, going: session.going }
    : await stepOf(ctx, userId)
  await storeSession(ctx, userId, { online })
  if (step) await storeStep(ctx, userId, step.spot, step.going)
  await forgetOldSpot(ctx, userId)
}

export async function isSessionCopied(
  ctx: QueryCtx,
  { _id: userId, online = false }: Doc<'users'>,
): Promise<boolean> {
  const session = await sessionRow(ctx, userId)
  if (session)
    return !session.spot && !session.going && session.online === online
  const { spot, seenUntil } = await beforeSessions(ctx, userId)
  return !spot && !online && seenUntil === undefined
}
