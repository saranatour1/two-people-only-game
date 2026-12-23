import { components, internal } from '../_generated/api'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { wastedRanking } from '../stats'
import { FLATS_PER_BUILDING, MAX_PLAYERS } from './catalog'
import { logEvent } from './house'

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

export async function residentsOf(
  ctx: QueryCtx,
  householdId: Id<'households'>,
) {
  return await ctx.db
    .query('users')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .take(MAX_PLAYERS)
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

/** Puts a player in a flat and returns the name their partner will see. */
export async function moveIn(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
) {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId: user._id },
  )
  const name = username ?? 'Someone'
  await ctx.db.patch('users', user._id, { name, householdId: household._id })
  const players = await residentsOf(ctx, household._id)
  await ctx.db.patch('households', household._id, {
    residents: players.map((player) => player._id),
    lit: players.some((player) => player.online),
  })
  return name
}

/**
 * Takes a player out of their flat. The invite changes, so an old link never
 * lets anyone back in. When the last person leaves, the flat is gone.
 */
export async function moveOut(
  ctx: MutationCtx,
  user: Doc<'users'>,
  household: Doc<'households'>,
) {
  await ctx.db.patch('users', user._id, {
    householdId: undefined,
    shift: undefined,
    spot: undefined,
  })
  const staying = await residentsOf(ctx, household._id)
  if (staying.length === 0) {
    await wastedRanking.deleteIfExists(ctx, household)
    await ctx.db.delete('households', household._id)
    await ctx.scheduler.runAfter(0, internal.households.clearDiary, {
      householdId: household._id,
    })
    return
  }
  await ctx.db.patch('households', household._id, {
    joinCode: await unusedJoinCode(ctx),
    residents: staying.map((player) => player._id),
    lit: staying.some((player) => player.online),
  })
  await logEvent(
    ctx,
    household._id,
    `${user.name ?? 'Someone'} moved out. ${household.petName} took their pillow.`,
  )
}
