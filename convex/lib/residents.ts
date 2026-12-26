import { components, internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { RANKING_WRITE_QUEUE, wastedRanking } from '../model/stats'
import { FLATS_PER_BUILDING } from './catalog'
import { endSearch, keepApart } from './flatmates'
import { noteChange } from './changes'
import { CHECK_IN_LASTS_MS } from './checkIn'
import { movedIn, movingOut } from './features'
import { logEvent } from './house'
import { JOIN_CODE_LASTS_MS } from './joinCode'
import { isSwapped, sillyName } from './names'
import { forgetOldHome } from './oldPlayers'
import { petPlaceWithout } from './pet'
import { patchPlayer } from './players'
import { endVisit, sendAllOut } from './visiting'
import { deleteRoom, syncRoom } from './rooms'
import { forgetSpot, seenFromAfar } from './coordinates'
import type { Spotted } from './coordinates'
import { forgetBedtime } from './bedtime'
import { endOnline, stayUntil } from './online'
import {
  keptBy,
  playersIn,
  removeResident,
  settleIn,
  storeBackup,
  storeShift,
  usersIn,
} from './users'
import type { User } from './users'
import { getHousehold, patchHousehold } from './household'
import type { Household } from './household'
import { doingOf } from './doing'

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 12

async function unusedJoinCode(ctx: MutationCtx): Promise<string> {
  for (;;) {
    const code = Array.from(
      { length: CODE_LENGTH },
      () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join('')
    if (!(await findByCode(ctx, code))) return code
  }
}

export async function freshJoinCode(ctx: MutationCtx) {
  const joinCode = await unusedJoinCode(ctx)
  const joinCodeExpiresAt = Date.now() + JOIN_CODE_LASTS_MS
  await ctx.scheduler.runAt(
    joinCodeExpiresAt,
    internal.model.households.expireCode,
    {
      joinCode,
    },
  )
  return { joinCode, joinCodeExpiresAt }
}

export async function findByCode(ctx: QueryCtx, raw: string) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (code.length !== CODE_LENGTH) return null
  const found = await ctx.db
    .query('households')
    .withIndex('by_joinCode', (q) => q.eq('joinCode', code))
    .unique()
  return found && (await getHousehold(ctx, found._id))
}

export async function residentsOf(
  ctx: MutationCtx,
  householdId: Id<'households'>,
) {
  return await seenFromAfar(ctx, await playersIn(ctx, householdId))
}

export async function partnerWithin(
  ctx: MutationCtx,
  household: Household<'players'>,
  { _id, spot: here }: Spotted,
  metres: number,
) {
  const residents = await residentsOf(ctx, household._id)
  const partner = residents.find((one) => one._id !== _id)
  const there = partner?.spot
  if (
    !partner?.online ||
    doingOf(partner, household, Date.now()).state !== 'free' ||
    !here ||
    !there ||
    here.place !== there.place ||
    Math.hypot(here.x - there.x, here.z - there.z) > metres
  )
    return null
  return partner
}

export async function freeFlat(ctx: MutationCtx) {
  const newest = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat')
    .order('desc')
    .first()
  const building = newest?.building ?? 1
  const neighbours = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)
  const taken = neighbours.map((neighbour) => neighbour.flat)
  for (let flat = 0; flat < FLATS_PER_BUILDING; flat++) {
    if (!taken.includes(flat)) return { building, flat }
  }
  return { building: building + 1, flat: 0 }
}

export async function settleName(
  ctx: MutationCtx,
  user: User,
  taken: string | undefined,
) {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId: user._id },
  )
  const isRenamed =
    user.name === undefined && username !== null && isSwapped(username)
  const name = isRenamed
    ? sillyName(Math.random, taken)
    : (user.name ?? username ?? 'Someone')
  if (name !== user.name) await ctx.db.patch('users', user._id, { name })
  return { name, isRenamed }
}

export async function moveIn(
  ctx: MutationCtx,
  user: User,
  household: Household,
) {
  const others = await usersIn(ctx, household._id)
  const named = await settleName(ctx, user, others.at(0)?.name)
  const keeps = await keptBy(ctx, user._id)
  await endSearch(ctx, user._id)
  await storeBackup(ctx, user._id, undefined)
  noteChange(ctx, household._id, { residents: others.map(({ _id }) => _id) })
  await settleIn(ctx, user._id, household._id)
  await stayUntil(
    ctx,
    { userId: user._id, householdId: household._id },
    Date.now() + CHECK_IN_LASTS_MS.open,
  )
  const players = await playersIn(ctx, household._id)
  await patchHousehold(ctx, household, {
    lit: players.some((player) => player.online),
    nextEventAt: undefined,
  })
  await syncRoom(ctx, household._id)
  await patchPlayer(ctx, user._id, {
    deadUntil: keeps?.deadUntil,
    jailUntil: keeps?.jailUntil,
    offences: keeps?.offences,
  })
  await movedIn(ctx, { userId: user._id, householdId: household._id }, keeps)
  return named
}

export async function moveOut(
  ctx: MutationCtx,
  user: User,
  { _id: householdId }: Pick<Household, '_id'>,
) {
  const kept = await movingOut(ctx, { userId: user._id, householdId })
  await endVisit(ctx, user._id, householdId)
  const household = (await getHousehold(
    ctx,
    householdId,
    'players',
    'visits',
    'clock',
    'petAt',
  ))!
  const { [user._id]: leaver, ...players } = household.players ?? {}
  await endOnline(ctx, { userId: user._id, householdId })
  await forgetBedtime(ctx, { userId: user._id, householdId })
  await removeResident(ctx, user._id)
  await forgetOldHome(ctx, user._id, householdId)
  await storeShift(ctx, user._id, undefined)
  await storeBackup(ctx, user._id, {
    ...kept,
    deadUntil: leaver?.deadUntil,
    jailUntil: leaver?.jailUntil,
    offences: leaver?.offences,
  })
  await forgetSpot(ctx, user._id)
  const staying = await playersIn(ctx, household._id)
  if (staying.length === 0) {
    await sendAllOut(ctx, household)
    await wastedRanking.deleteIfExists(ctx, household, RANKING_WRITE_QUEUE)
    await ctx.db.delete('households', household._id)
    await deleteRoom(ctx, household._id)
    await ctx.scheduler.runAfter(0, internal.model.households.clearDiary, {
      householdId: household._id,
    })
    return
  }
  for (const { _id } of staying) await keepApart(ctx, user._id, _id)
  const lit = staying.some((player) => player.online)
  await patchHousehold(ctx, household, {
    ...(await freshJoinCode(ctx)),
    lit,
    ...(!lit &&
      household.clock && {
        clock: { pausedAt: household.clock.pausedAt ?? Date.now() },
      }),
    players,
    petAt: petPlaceWithout(household.petAt, user._id),
  })
  await syncRoom(ctx, household._id)
  await logEvent(
    ctx,
    household._id,
    `${user.name ?? 'Someone'} moved out. ${household.petName} took their pillow.`,
    { kind: 'home', by: user._id },
  )
}
