import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships'
import { validate } from 'convex-helpers/validators'
import { internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { MAX_PLAYERS } from './catalog'
import { coordinatesRow, storeStep } from './coordinates'
import { getHousehold, patchHousehold } from './household'
import { blobLook, lookValidator } from './look'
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
  user: Doc<'users'>,
): Promise<void> {
  const { _id: userId } = user
  if (await isWaitingForRepair(ctx, user)) return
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
  'linkedTwice',
] as const
export type Outcome = (typeof OUTCOMES)[number]

const rowsOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  getManyFrom(ctx.db, 'residents', 'by_userId', userId)

const homeAt = async (ctx: QueryCtx, id: Id<'households'> | undefined) =>
  id ? await getHousehold(ctx, id) : null

export async function outcomeFor(
  ctx: QueryCtx,
  { _id: userId, householdId: oldId }: Doc<'users'>,
): Promise<Outcome> {
  const rows = await rowsOf(ctx, userId)
  if (rows.length > 1) return 'linkedTwice'
  const home = await homeAt(ctx, rows[0]?.householdId)
  if (home) return !oldId || home._id === oldId ? 'linked' : 'livesElsewhere'
  if (!oldId) return 'homeless'
  if (!(await homeAt(ctx, oldId))) return 'homeIsGone'
  const residents = await usersIn(ctx, oldId)
  return residents.length < MAX_PLAYERS ? 'toLink' : 'homeIsFull'
}

async function isWaitingForRepair(
  ctx: QueryCtx,
  user: Doc<'users'>,
): Promise<boolean> {
  const outcome = await outcomeFor(ctx, user)
  if (outcome === 'homeless')
    return Boolean(user.keeps) && !(await keptBy(ctx, user._id))
  return outcome !== 'linked'
}

export async function linkAgain(
  ctx: MutationCtx,
  user: Doc<'users'>,
): Promise<void> {
  const { _id: userId, householdId, movedInAt = 0 } = user
  const outcome = await outcomeFor(ctx, user)
  if (outcome === 'linkedTwice') return
  const look = blobLook(user.look)
  if (validate(lookValidator, look) && !(await lookOf(ctx, userId)))
    await storeLook(ctx, userId, look)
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
  await listAgain(ctx, householdId)
  if (outcome === 'toLink') await fillPresence(ctx, user, householdId)
}

async function listAgain(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  const household = (await homeAt(ctx, householdId))!
  const living = (await usersIn(ctx, householdId)).map(({ _id }) => _id)
  if (household.residents?.join() === living.join()) return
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
    await ctx.scheduler.runAt(shift.endsAt, internal.model.house.finishShift, {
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

export async function forgetOldHome(
  ctx: MutationCtx,
  userId: Id<'users'>,
  left: Id<'households'>,
): Promise<void> {
  const user = await ctx.db.get('users', userId)
  if (user?.householdId !== left) return
  await ctx.db.patch('users', userId, {
    householdId: undefined,
    movedInAt: undefined,
    shift: undefined,
  })
}
