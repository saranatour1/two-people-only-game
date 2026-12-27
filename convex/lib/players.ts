import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { wakeUp } from '../model/sleep'
import { doingOf, isGone } from './doing'
import { healthGone } from './features'
import { foodAfter, foodLevel } from './food'
import { healthAfter, withOffence } from './health'
import { petPlaceWithout } from './pet'
import {
  keptBy,
  playersIn,
  storeBackup,
  storeShift,
  userOf,
  usersIn,
  withShift,
} from './users'
import { getHousehold, patchHousehold } from './household'
import type { Household, WholeHousehold } from './household'

export type Player = NonNullable<WholeHousehold['players']>[Id<'users'>]

async function homeOf(ctx: MutationCtx, userId: Id<'users'>) {
  const user = await userOf(ctx, userId)
  const household =
    user?.householdId && (await getHousehold(ctx, user.householdId, 'players'))
  return user && household ? { user, household } : null
}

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
  await patchHousehold(
    ctx,
    { _id },
    {
      players: { ...players, [userId]: { ...player, ...patch } },
    },
  )
}

export async function sendToJail(
  ctx: MutationCtx,
  userId: Id<'users'>,
  forMs: number,
): Promise<void> {
  const until = Date.now() + forMs
  const home = await homeOf(ctx, userId)
  if (!home) {
    if (!(await userOf(ctx, userId))) return
    const keeps = await keptBy(ctx, userId)
    await storeBackup(ctx, userId, {
      ...keeps,
      jailUntil: Math.max(keeps?.jailUntil ?? 0, until),
    })
    return
  }
  await patchHousehold(ctx, home.household, 'petAt', ({ petAt }) => ({
    petAt: petPlaceWithout(petAt, userId),
  }))
  await storeShift(ctx, userId, undefined)
  await wakeUp(ctx, { userId, householdId: home.household._id })
  await patchPlayer(ctx, userId, ({ jailUntil }) => ({
    jailUntil: Math.max(jailUntil ?? 0, until),
  }))
}

export async function letBothDie(
  ctx: MutationCtx,
  causedBy: Id<'users'>,
  forMs: number,
): Promise<void> {
  const home = await homeOf(ctx, causedBy)
  if (!home) return
  const until = Date.now() + forMs
  await storeShift(ctx, causedBy, undefined)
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

export async function layDown(
  ctx: MutationCtx,
  who: { userId: Id<'users'>; householdId: Id<'households'> },
): Promise<void> {
  const household = await getHousehold(ctx, who.householdId, 'petAt')
  if (!household) return
  await patchHousehold(ctx, household, {
    petAt: petPlaceWithout(household.petAt, who.userId),
  })
  await storeShift(ctx, who.userId, undefined)
  await wakeUp(ctx, who)
  await patchPlayer(ctx, who.userId, { downAt: Date.now() })
}

async function someoneIsUp(
  ctx: MutationCtx,
  household: Household<'players'>,
): Promise<boolean> {
  const now = Date.now()
  const residents = await playersIn(ctx, household._id)
  return residents.some((resident) => {
    const asleep = household.players?.[resident._id]?.asleepSince
    const { state } = doingOf(resident, household, now)
    return resident.online && !asleep && !isGone(state)
  })
}

export async function hurt(
  ctx: MutationCtx,
  userId: Id<'users'>,
  amount: number,
): Promise<void> {
  const home = await homeOf(ctx, userId)
  if (!home || !(await someoneIsUp(ctx, home.household))) return
  const { household } = home
  const user = await withShift(ctx, home.user)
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

export async function feed(
  ctx: MutationCtx,
  userId: Id<'users'>,
  amount: number,
): Promise<void> {
  const now = Date.now()
  await patchPlayer(ctx, userId, ({ food, asleepSince }) => ({
    food: {
      level: foodAfter(foodLevel(food, asleepSince, now), amount),
      at: now,
    },
  }))
}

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
