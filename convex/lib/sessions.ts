import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { doorTo, doorsAround } from './rooms'

type Session = Doc<'sessions'>
type Presence = Pick<Session, 'spot' | 'going' | 'seenUntil' | 'looksAt'>
type Spot = NonNullable<Session['spot']>

const rowOf = async (ctx: QueryCtx, userId: Id<'users'>) =>
  await ctx.db
    .query('sessions')
    .withIndex('by_userId_and_place', (q) => q.eq('userId', userId))
    .unique()

const whereaboutsRowsOf = async (ctx: QueryCtx, userId: Id<'users'>) =>
  await ctx.db
    .query('whereabouts')
    .withIndex('by_userId_and_place', (q) => q.eq('userId', userId))
    .take(2)

async function presenceBeforeSessions(
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Presence> {
  const rows = await whereaboutsRowsOf(ctx, userId)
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

export const presenceOf = async (
  ctx: QueryCtx,
  userId: Id<'users'>,
): Promise<Presence> =>
  (await rowOf(ctx, userId)) ?? (await presenceBeforeSessions(ctx, userId))

const stepFrom = ({ spot, going }: Presence) =>
  spot ? { spot, going: going ?? null } : null

export const stepOf = async (ctx: QueryCtx, userId: Id<'users'>) =>
  stepFrom(await presenceOf(ctx, userId))

export async function partnerStepOf(
  ctx: QueryCtx,
  { _id: me, householdId }: Doc<'users'>,
) {
  const door = householdId && (await doorTo(ctx, householdId))
  const partnerId = door && door.players.find((userId) => userId !== me)
  return partnerId
    ? { userId: partnerId, step: await stepOf(ctx, partnerId) }
    : null
}

export async function withSpot(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<Doc<'users'>> {
  const { spot } = await presenceOf(ctx, user._id)
  return { ...user, spot }
}

export async function seenFromAfar(
  ctx: MutationCtx,
  users: Array<Doc<'users'>>,
): Promise<Array<Doc<'users'>>> {
  const spots: Array<Spot | null> = await ctx.runQuery(
    internal.presence.spots,
    { userIds: users.map(({ _id }) => _id) },
    { useStaleSnapshot: true },
  )
  return users.map((user, at) => ({ ...user, spot: spots[at] ?? undefined }))
}

export async function playerWithSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<Doc<'users'> | null> {
  const user = await ctx.db.get('users', userId)
  return user && (await seenFromAfar(ctx, [user]))[0]
}

export async function storeSession(
  ctx: MutationCtx,
  userId: Id<'users'>,
  change: Partial<Presence>,
): Promise<void> {
  const row = await rowOf(ctx, userId)
  if (row) await ctx.db.patch('sessions', row._id, change)
  else
    await ctx.db.insert('sessions', {
      ...(await presenceBeforeSessions(ctx, userId)),
      ...change,
      userId,
    })
}

export async function updateStoredSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
  spot: Spot,
  going?: Session['going'],
): Promise<boolean> {
  const row = await rowOf(ctx, userId)
  if (!row?.spot) return false
  await ctx.db.patch('sessions', row._id, { spot, going })
  return true
}

export async function extendVisit(
  ctx: MutationCtx,
  userId: Id<'users'>,
  seenUntil: number,
): Promise<boolean> {
  const row = await rowOf(ctx, userId)
  if (!row?.spot || (row.seenUntil ?? 0) <= Date.now()) return false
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
      places.map((place) =>
        ctx.db
          .query('sessions')
          .withIndex('by_userId_and_place', (q) =>
            q.eq('userId', userId).eq('spot.place', place),
          )
          .unique(),
      ),
    ),
  )
  return found.filter((session) => session !== null)
}

export const forgetSpot = (ctx: MutationCtx, userId: Id<'users'>) =>
  storeSession(ctx, userId, {
    spot: undefined,
    going: undefined,
  })

export async function forgetSession(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const row = await rowOf(ctx, userId)
  if (row) await ctx.db.delete('sessions', row._id)
  for (const old of await whereaboutsRowsOf(ctx, userId))
    await ctx.db.delete('whereabouts', old._id)
}
