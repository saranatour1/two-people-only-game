import { components, internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { RANKING_WRITE_QUEUE, wastedRanking } from '../stats'
import { FLATS_PER_BUILDING, MAX_PLAYERS } from './catalog'
import { movedIn, movingOut } from './features'
import { logEvent } from './house'
import { JOIN_CODE_LASTS_MS } from './joinCode'
import { isAd, sillyName } from './names'
import { petPlaceWithout } from './pet'
import { patchPlayer } from './players'
import { endVisit, sendAllOut } from './visiting'
import { deleteRoom, syncRoom } from './rooms'
import { forgetSpot, seenFromAfar } from './sessions'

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
  await ctx.scheduler.runAt(joinCodeExpiresAt, internal.households.expireCode, {
    joinCode,
  })
  return { joinCode, joinCodeExpiresAt }
}

export async function findByCode(ctx: QueryCtx, raw: string) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (code.length !== CODE_LENGTH) return null
  return await ctx.db
    .query('households')
    .withIndex('by_joinCode', (q) => q.eq('joinCode', code))
    .unique()
}

export async function usersIn(ctx: QueryCtx, householdId: Id<'households'>) {
  return await ctx.db
    .query('users')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .take(MAX_PLAYERS)
}

export async function residentsOf(
  ctx: MutationCtx,
  householdId: Id<'households'>,
) {
  return await seenFromAfar(ctx, await usersIn(ctx, householdId))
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

export async function moveIn(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
) {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId: user._id },
  )
  const isRenamed =
    user.name === undefined && username !== null && isAd(username)
  const partner = isRenamed
    ? (await usersIn(ctx, household._id))[0]?.name
    : undefined
  const name = isRenamed
    ? sillyName(Math.random, partner)
    : (user.name ?? username ?? 'Someone')
  const { keeps } = (await ctx.db.get('users', user._id))!
  await ctx.db.patch('users', user._id, {
    name,
    householdId: household._id,
    movedInAt: Date.now(),
    keeps: undefined,
  })
  const players = await usersIn(ctx, household._id)
  await ctx.db.patch('households', household._id, {
    residents: players.map((player) => player._id),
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
  return { name, isRenamed }
}

export async function moveOut(
  ctx: MutationCtx,
  user: Doc<'users'>,
  { _id: householdId }: Pick<Doc<'households'>, '_id'>,
) {
  const kept = await movingOut(ctx, { userId: user._id, householdId })
  await endVisit(ctx, user._id, householdId)
  const household = (await ctx.db.get('households', householdId))!
  const { [user._id]: leaver, ...players } = household.players ?? {}
  await ctx.db.patch('users', user._id, {
    householdId: undefined,
    movedInAt: undefined,
    shift: undefined,
    keeps: {
      ...kept,
      deadUntil: leaver?.deadUntil,
      jailUntil: leaver?.jailUntil,
      offences: leaver?.offences,
    },
  })
  await forgetSpot(ctx, user._id)
  const staying = await usersIn(ctx, household._id)
  if (staying.length === 0) {
    await sendAllOut(ctx, household)
    await wastedRanking.deleteIfExists(ctx, household, RANKING_WRITE_QUEUE)
    await ctx.db.delete('households', household._id)
    await deleteRoom(ctx, household._id)
    await ctx.scheduler.runAfter(0, internal.households.clearDiary, {
      householdId: household._id,
    })
    return
  }
  const lit = staying.some((player) => player.online)
  await ctx.db.patch('households', household._id, {
    ...(await freshJoinCode(ctx)),
    residents: staying.map((player) => player._id),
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
