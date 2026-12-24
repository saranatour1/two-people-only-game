import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { wakeUp } from '../sleep'
import { doingOf, isGone } from './doing'
import { healthGone } from './features'
import { healthAfter, withOffence } from './health'
import { petPlaceWithout } from './pet'
import { usersIn } from './residents'

export type Player = NonNullable<Doc<'households'>['players']>[Id<'users'>]

/** Read again every time: one mutation may change the same flat more than once. */
async function homeOf(ctx: MutationCtx, userId: Id<'users'>) {
  const user = await ctx.db.get('users', userId)
  const household =
    user?.householdId && (await ctx.db.get('households', user.householdId))
  return user && household ? { user, household } : null
}

/**
 * The only way to change what a flat stores about a player. It works from what
 * is stored now, so two changes in one mutation never undo each other. Does
 * nothing for someone without a flat.
 */
export async function patchPlayer(
  ctx: MutationCtx,
  userId: Id<'users'>,
  change: Partial<Player> | ((player: Player) => Partial<Player>),
): Promise<void> {
  const home = await homeOf(ctx, userId)
  if (!home) return
  const { _id, players } = home.household
  const player = players?.[userId] ?? {}
  const patch = typeof change === 'function' ? change(player) : change
  await ctx.db.patch('households', _id, {
    players: { ...players, [userId]: { ...player, ...patch } },
  })
}

/** Starts a shift, or ends it without pay. The flat keeps a copy of the end time. */
export async function setShift(
  ctx: MutationCtx,
  userId: Id<'users'>,
  shift: Doc<'users'>['shift'],
): Promise<void> {
  await ctx.db.patch('users', userId, { shift })
  await patchPlayer(ctx, userId, { shiftEndsAt: shift?.endsAt })
}

/**
 * Locks a player up and wakes them. Their shift ends unpaid, and a pet that was
 * with them goes home. Never shortens an older sentence. Someone without a flat
 * takes the sentence along to their next one.
 */
export async function sendToJail(
  ctx: MutationCtx,
  userId: Id<'users'>,
  forMs: number,
): Promise<void> {
  const until = Date.now() + forMs
  const home = await homeOf(ctx, userId)
  if (!home) {
    const user = await ctx.db.get('users', userId)
    if (user)
      await ctx.db.patch('users', userId, {
        keeps: {
          ...user.keeps,
          jailUntil: Math.max(user.keeps?.jailUntil ?? 0, until),
        },
      })
    return
  }
  await ctx.db.patch('households', home.household._id, {
    petAt: petPlaceWithout(home.household.petAt, userId),
  })
  await setShift(ctx, userId, undefined)
  await wakeUp(ctx, { userId, householdId: home.household._id })
  await patchPlayer(ctx, userId, ({ jailUntil }) => ({
    jailUntil: Math.max(jailUntil ?? 0, until),
  }))
}

/**
 * When one dies, both do. They come back healthy and awake. Only the one who
 * caused it loses their shift: a partner at work is still paid.
 */
export async function letBothDie(
  ctx: MutationCtx,
  causedBy: Id<'users'>,
  forMs: number,
): Promise<void> {
  const home = await homeOf(ctx, causedBy)
  if (!home) return
  const until = Date.now() + forMs
  await setShift(ctx, causedBy, undefined)
  for (const { _id } of await usersIn(ctx, home.household._id)) {
    await wakeUp(ctx, { userId: _id, householdId: home.household._id })
    await patchPlayer(ctx, _id, ({ deadUntil }) => ({
      deadUntil: Math.max(deadUntil ?? 0, until),
      hospitalUntil: undefined,
      downAt: undefined,
      health: undefined,
    }))
  }
}

/**
 * They cannot stand any more. Their shift ends unpaid, and a pet that was with
 * them goes home.
 */
export async function layDown(
  ctx: MutationCtx,
  who: { userId: Id<'users'>; householdId: Id<'households'> },
): Promise<void> {
  const household = await ctx.db.get('households', who.householdId)
  if (!household) return
  await ctx.db.patch('households', household._id, {
    petAt: petPlaceWithout(household.petAt, who.userId),
  })
  await setShift(ctx, who.userId, undefined)
  await wakeUp(ctx, who)
  await patchPlayer(ctx, who.userId, { downAt: Date.now() })
}

/** Nothing bad happens to a flat while nobody is there to do something about it. */
async function someoneIsUp(
  ctx: MutationCtx,
  household: Doc<'households'>,
): Promise<boolean> {
  const now = Date.now()
  const residents = await usersIn(ctx, household._id)
  return residents.some((resident) => {
    // Asked directly, because work and jail outrank sleep in `doing`.
    const asleep = household.players?.[resident._id]?.asleepSince
    const { state } = doingOf(resident, household, now)
    return resident.online && !asleep && !isGone(state)
  })
}

/** Takes health away. At 0 the death feature decides what happens. */
export async function hurt(
  ctx: MutationCtx,
  userId: Id<'users'>,
  amount: number,
): Promise<void> {
  const home = await homeOf(ctx, userId)
  if (!home || !(await someoneIsUp(ctx, home.household))) return
  const { user, household } = home
  if (isGone(doingOf(user, household, Date.now()).state)) return
  const health = healthAfter(household.players?.[userId]?.health, -amount)
  await patchPlayer(ctx, userId, { health })
  if (health === 0)
    await healthGone(ctx, { householdId: household._id, userId })
}

export async function heal(
  ctx: MutationCtx,
  userId: Id<'users'>,
  amount: number,
): Promise<void> {
  await patchPlayer(ctx, userId, ({ health }) => ({
    health: healthAfter(health, amount),
  }))
}

/** Notes that a player did something they should not have. */
export async function offend(
  ctx: MutationCtx,
  userId: Id<'users'>,
  kind: string,
): Promise<void> {
  const home = await homeOf(ctx, userId)
  if (!home || !(await someoneIsUp(ctx, home.household))) return
  await patchPlayer(ctx, userId, ({ offences }) => ({
    offences: withOffence(offences, { kind, at: Date.now() }),
  }))
}
