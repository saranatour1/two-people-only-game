import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import type { NeedName } from './lib/catalog'
import { NEED_ALARM_LEVEL, needLevel } from './lib/catalog'
import { GAME_HOUR, afterPause, broughtCloser } from './lib/clock'
import { patchHousehold, scheduleNeedAlarm } from './lib/house'
import { setShift } from './lib/players'
import { usersIn } from './lib/residents'
import { AWAKE_MS } from './lib/sleep'

const NEEDS: ReadonlyArray<NeedName> = ['food', 'fun']
const REAL_HOUR = 60 * 60_000
/** How long energy lasted before an hour took five minutes. */
const AWAKE_BEFORE_MS = 3 * REAL_HOUR

/**
 * Moves the times from which needs, affection and energy are worked out. For
 * energy, `until` is when that player went to sleep, or now.
 */
async function moveTimes(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  now: number,
  move: {
    hours: (at: number) => number
    energy: (at: number, until: number) => number
  },
) {
  await patchHousehold(ctx, { _id: householdId }, (house) => {
    const { needs, care, sleep, players } = house
    const { food, fun } = needs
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
      ...(sleep && {
        sleep: { ...sleep, players: Object.fromEntries(sleepers) },
      }),
    }
  })
  const house = (await ctx.db.get('households', householdId))!
  // The alarms from before see that the time has changed, and stay quiet. Whoever
  // is dead gets new ones when they come back.
  for (const name of NEEDS) {
    const need = house.needs[name]
    if (need.at <= now && needLevel(name, need, now) > NEED_ALARM_LEVEL)
      await scheduleNeedAlarm(ctx, householdId, name, need)
  }
}

/** A shift that began when an hour took an hour ends after what is left in game hours. */
async function hurryShifts(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  now: number,
) {
  for (const { _id: userId, shift } of await usersIn(ctx, householdId)) {
    if (!shift || shift.endsAt <= now) continue
    const endsAt = broughtCloser(shift.endsAt, now, REAL_HOUR / GAME_HOUR)
    await setShift(ctx, userId, { ...shift, endsAt })
    await ctx.scheduler.runAt(endsAt, internal.house.finishShift, {
      userId,
      householdId,
      endsAt,
    })
  }
}

/** Called when a player arrives: time goes on where it stopped. */
export async function runClock(
  ctx: MutationCtx,
  { _id, clock }: Pick<Doc<'households'>, '_id' | 'clock'>,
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

/** Called when the last player in a flat is gone. */
export async function pauseClock(
  ctx: MutationCtx,
  householdId: Id<'households'>,
): Promise<void> {
  await patchHousehold(ctx, { _id: householdId }, ({ clock }) =>
    clock && clock.pausedAt === undefined
      ? { clock: { pausedAt: Date.now() } }
      : {},
  )
}
