import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { MAX_PLAYERS } from './catalog'
import { coordinatesRow, storeStep } from './coordinates'
import { getHousehold, patchHousehold } from './household'
import { blobLook } from './look'
import { stayUntil } from './online'
import { syncRoom } from './rooms'
import {
  homeIdOf,
  keptBy,
  lookOf,
  messagesVisibleFrom,
  playerOf,
  removeResident,
  shiftOf,
  storeBackup,
  storeLook,
  storeShift,
  usersIn,
} from './users'

const placesOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  getManyFrom(ctx.db, 'whereabouts', 'by_userId_and_place', userId, 'userId')

const sessionRow = (ctx: QueryCtx, userId: Id<'users'>) =>
  getOneFrom(ctx.db, 'sessions', 'by_userId_and_place', userId, 'userId')

export async function fillOldFields(
  ctx: MutationCtx,
  { _id: userId }: Doc<'users'>,
): Promise<void> {
  const player = await playerOf(ctx, userId)
  const householdId = await homeIdOf(ctx, userId)
  await ctx.db.patch('users', userId, {
    householdId,
    movedInAt: householdId && (await messagesVisibleFrom(ctx, userId)),
    look: (await lookOf(ctx, userId)) ?? undefined,
    shift: player?.shift,
    keeps: await keptBy(ctx, userId),
    online: player?.online,
  })
  if (!(await coordinatesRow(ctx, userId))) await forgetOldSpot(ctx, userId)
}

async function forgetOldSpot(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const session = await sessionRow(ctx, userId)
  if (session)
    await ctx.db.patch('sessions', session._id, {
      spot: undefined,
      going: undefined,
    })
  else await ctx.db.insert('sessions', { userId })
}

export async function forgetOldPresence(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const session = await sessionRow(ctx, userId)
  if (session) await ctx.db.delete('sessions', session._id)
  for (const { _id } of await placesOf(ctx, userId))
    await ctx.db.delete('whereabouts', _id)
}

export const OUTCOMES = [
  'linked',
  'toLink',
  'homeless',
  'livesElsewhere',
  'homeIsGone',
  'homeIsFull',
] as const
export type Outcome = (typeof OUTCOMES)[number]

const homeAt = async (ctx: QueryCtx, id: Id<'households'> | undefined) =>
  id ? await getHousehold(ctx, id) : null

export async function outcomeFor(
  ctx: QueryCtx,
  { _id: userId, householdId: oldId }: Doc<'users'>,
): Promise<Outcome> {
  const home = await homeAt(ctx, await homeIdOf(ctx, userId))
  if (home) return !oldId || home._id === oldId ? 'linked' : 'livesElsewhere'
  if (!oldId) return 'homeless'
  if (!(await homeAt(ctx, oldId))) return 'homeIsGone'
  const residents = await usersIn(ctx, oldId)
  return residents.length < MAX_PLAYERS ? 'toLink' : 'homeIsFull'
}

export async function linkAgain(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<void> {
  const { _id: userId, householdId, movedInAt = 0 } = user
  const outcome = await outcomeFor(ctx, user)
  const look = blobLook(user.look)
  if (look && !(await lookOf(ctx, userId))) await storeLook(ctx, userId, look)
  if (outcome === 'homeless' && user.keeps && !(await keptBy(ctx, userId)))
    await storeBackup(ctx, userId, user.keeps)
  if (outcome !== 'linked' && outcome !== 'livesElsewhere')
    await removeResident(ctx, userId)
  if (outcome === 'toLink')
    await ctx.db.insert('residents', {
      userId,
      householdId: householdId!,
      messagesVisibleFrom: movedInAt,
    })
  if ((await homeIdOf(ctx, userId)) !== householdId || !householdId) return
  await listAgain(ctx, householdId, userId)
  if (outcome === 'toLink') await fillPresence(ctx, user, householdId)
}

async function listAgain(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
): Promise<void> {
  const household = (await homeAt(ctx, householdId))!
  if (household.residents?.includes(userId)) return
  const living = (await usersIn(ctx, householdId)).map(({ _id }) => _id)
  await patchHousehold(ctx, household, { residents: living })
  await syncRoom(ctx, householdId)
}

async function fillPresence(
  ctx: MutationCtx,
  { _id: userId, shift, online, spot: firstSpot }: Doc<'users'>,
  householdId: Id<'households'>,
): Promise<void> {
  const who = { userId, householdId }
  if (shift && !(await shiftOf(ctx, userId))) {
    await storeShift(ctx, userId, shift)
    await ctx.scheduler.runAt(shift.endsAt, internal.house.finishShift, {
      ...who,
      endsAt: shift.endsAt,
    })
  }
  if (!(await coordinatesRow(ctx, userId))) {
    const session = await sessionRow(ctx, userId)
    const places = await placesOf(ctx, userId)
    const place = places.find(({ spot }) => spot)
    const { spot, going } = session ?? place ?? { spot: firstSpot }
    if (spot) await storeStep(ctx, userId, spot, going)
  }
  if (online) await stayUntil(ctx, who, Date.now())
}
