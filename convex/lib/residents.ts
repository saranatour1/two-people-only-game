import { components, internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { RANKING_WRITE_QUEUE, wastedRanking } from '../stats'
import { FLATS_PER_BUILDING, MAX_PLAYERS } from './catalog'
import { movedIn, movingOut } from './features'
import { logEvent } from './house'
import { isAd, sillyName } from './names'
import { petPlaceWithout } from './pet'
import { patchPlayer } from './players'
import { endVisit, sendAllOut } from './visiting'
import { forgetSpot, seenFromAfar } from './whereabouts'

// No 0/O, 1/I/L, so a code can be read out loud.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// Long enough that guessing a stranger's code is hopeless.
const CODE_LENGTH = 12

export async function unusedJoinCode(ctx: MutationCtx): Promise<string> {
  for (;;) {
    const code = Array.from(
      { length: CODE_LENGTH },
      () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join('')
    if (!(await findByCode(ctx, code))) return code
  }
}

export async function findByCode(ctx: QueryCtx, raw: string) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (code.length !== CODE_LENGTH) return null
  return await ctx.db
    .query('households')
    .withIndex('by_joinCode', (q) => q.eq('joinCode', code))
    .unique()
}

/** Who lives in a flat, for queries: it does not say where they are. */
export async function usersIn(ctx: QueryCtx, householdId: Id<'households'>) {
  return await ctx.db
    .query('users')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .take(MAX_PLAYERS)
}

/** The same with where everyone is, for mutations that need to know. */
export async function residentsOf(
  ctx: MutationCtx,
  householdId: Id<'households'>,
) {
  return await seenFromAfar(ctx, await usersIn(ctx, householdId))
}

/** The next free front door: in the newest building, or in a new one. */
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

/**
 * Puts a player in a flat and returns the name their partner will see, which is
 * their username unless that is an ad. They keep signing in with the username.
 */
export async function moveIn(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
) {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId: user._id },
  )
  // Whoever has a name already keeps it, from one flat to the next.
  const isRenamed =
    user.name === undefined && username !== null && isAd(username)
  const partner = isRenamed
    ? (await usersIn(ctx, household._id))[0]?.name
    : undefined
  const name = isRenamed
    ? sillyName(Math.random, partner)
    : (user.name ?? username ?? 'Someone')
  // Read again: someone who just left another flat has things with them.
  const { keeps } = (await ctx.db.get('users', user._id))!
  await ctx.db.patch('users', user._id, {
    name,
    householdId: household._id,
    keeps: undefined,
  })
  const players = await usersIn(ctx, household._id)
  await ctx.db.patch('households', household._id, {
    residents: players.map((player) => player._id),
    lit: players.some((player) => player.online),
    // Nothing happens the moment someone moves in.
    nextEventAt: undefined,
  })
  await patchPlayer(ctx, user._id, {
    deadUntil: keeps?.deadUntil,
    jailUntil: keeps?.jailUntil,
    offences: keeps?.offences,
  })
  await movedIn(ctx, { userId: user._id, householdId: household._id }, keeps)
  return { name, isRenamed }
}

/**
 * Takes a player out of their flat. The invite changes, so an old link never
 * lets anyone back in. Death, jail and offences go with them. When the last
 * person leaves, the flat is gone.
 */
export async function moveOut(
  ctx: MutationCtx,
  user: Doc<'users'>,
  { _id: householdId }: Pick<Doc<'households'>, '_id'>,
) {
  const kept = await movingOut(ctx, { userId: user._id, householdId })
  await endVisit(ctx, user._id, householdId)
  // Read after the features cleaned up, because they may have changed it.
  const household = (await ctx.db.get('households', householdId))!
  const { [user._id]: leaver, ...players } = household.players ?? {}
  await ctx.db.patch('users', user._id, {
    householdId: undefined,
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
    await ctx.scheduler.runAfter(0, internal.households.clearDiary, {
      householdId: household._id,
    })
    return
  }
  const lit = staying.some((player) => player.online)
  await ctx.db.patch('households', household._id, {
    joinCode: await unusedJoinCode(ctx),
    residents: staying.map((player) => player._id),
    lit,
    // Time stops for whoever stays, unless they are playing.
    ...(!lit &&
      household.clock && {
        clock: { pausedAt: household.clock.pausedAt ?? Date.now() },
      }),
    players,
    petAt: petPlaceWithout(household.petAt, user._id),
  })
  await logEvent(
    ctx,
    household._id,
    `${user.name ?? 'Someone'} moved out. ${household.petName} took their pillow.`,
    { kind: 'home', by: user._id },
  )
}
