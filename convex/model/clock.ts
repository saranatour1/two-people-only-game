import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { NeedName } from '../lib/catalog'
import { NEED_ALARM_LEVEL, needLevel } from '../lib/catalog'
import { GAME_HOUR, afterPause, broughtCloser } from '../lib/clock'
import { scheduleNeedAlarm } from '../lib/house'
import { AWAKE_MS } from '../lib/sleep'
import { playersIn, storeShift } from '../lib/users'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'

const NEEDS: ReadonlyArray<NeedName> = ['food', 'fun']
const REAL_HOUR = 60 * 60_000
const AWAKE_BEFORE_MS = 3 * REAL_HOUR

async function moveTimes(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  now: number,
  move: {
    hours: (at: number) => number
    energy: (at: number, until: number) => number
  },
) {
  await patchHousehold(
    ctx,
    { _id: householdId },
    'needs',
    'care',
    'sleep',
    'players',
    'rental',
    (house) => {
      const { needs, care, sleep, players, rental } = house
      const { food, fun } = needs
      const eaters = Object.entries(players ?? {}).map(([id, one]) => {
        if (!one.food) return [id, one]
        const at = move.energy(one.food.at, one.asleepSince ?? now)
        return [id, { ...one, food: { ...one.food, at } }]
      })
      const sleepers = Object.entries(sleep?.players ?? {}).map(([id, one]) => {
        const { energy } = one
        if (!energy) return [id, one]
        const until = players?.[id as Id<'users'>]?.asleepSince ?? now
        const at = move.energy(energy.at, until)
        return [id, { ...one, energy: { ...energy, at } }]
      })
      return {
        clock: {},
        needs: {
          food: { ...food, at: move.hours(food.at) },
          fun: { ...fun, at: move.hours(fun.at) },
        },
        ...(care?.affection && {
          care: {
            ...care,
            affection: { ...care.affection, at: move.hours(care.affection.at) },
          },
        }),
        ...(rental && {
          rental: {
            ...rental,
            rides: Object.fromEntries(
              Object.entries(rental.rides).map(([id, ride]) => [
                id,
                { ...ride, since: move.hours(ride.since) },
              ]),
            ),
          },
        }),
        ...(players && { players: Object.fromEntries(eaters) }),
        ...(sleep && {
          sleep: { ...sleep, players: Object.fromEntries(sleepers) },
        }),
      }
    },
  )
  const house = (await getHousehold(ctx, householdId, 'needs'))!
  for (const name of NEEDS) {
    const need = house.needs[name]
    if (need.at <= now && needLevel(name, need, now) > NEED_ALARM_LEVEL)
      await scheduleNeedAlarm(ctx, householdId, name, need)
  }
}

async function hurryShifts(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  now: number,
) {
  for (const { _id: userId, shift } of await playersIn(ctx, householdId)) {
    if (!shift || shift.endsAt <= now) continue
    const endsAt = broughtCloser(shift.endsAt, now, REAL_HOUR / GAME_HOUR)
    await storeShift(ctx, userId, { ...shift, endsAt })
    await ctx.scheduler.runAt(endsAt, internal.model.house.finishShift, {
      userId,
      householdId,
      endsAt,
    })
  }
}

export async function runClock(
  ctx: MutationCtx,
  { _id, clock }: Pick<Household<'clock'>, '_id' | 'clock'>,
): Promise<void> {
  const now = Date.now()
  if (!clock) {
    const faster = REAL_HOUR / GAME_HOUR
    await moveTimes(ctx, _id, now, {
      hours: (at) => (at > now ? at : broughtCloser(at, now, faster)),
      energy: (at, until) =>
        at > until ? at : broughtCloser(at, until, AWAKE_BEFORE_MS / AWAKE_MS),
    })
    await hurryShifts(ctx, _id, now)
    return
  }
  const { pausedAt } = clock
  if (pausedAt === undefined) return
  await moveTimes(ctx, _id, now, {
    hours: (at) => afterPause(at, pausedAt, now),
    energy: (at, until) => afterPause(at, pausedAt, until),
  })
}

export async function pauseClock(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  await patchHousehold(ctx, { _id: householdId }, 'clock', ({ clock }) =>
    clock && clock.pausedAt === undefined
      ? { clock: { pausedAt: Date.now() } }
      : {},
  )
}
