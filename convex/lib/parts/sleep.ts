import type { sleep as rows } from '../rows/sleep.ts'
import type { Infer } from 'convex/values'
import type { Bag, home } from '../sleep.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

const bottlesIn = (bag: Bag | undefined) => ({
  cans: bag?.can,
  waterBottles: bag?.water,
  beerBottles: bag?.beer,
})

const bagOf = (
  row:
    { cans?: number; waterBottles?: number; beerBottles?: number } | undefined,
): Bag | undefined =>
  row && { can: row.cans, water: row.waterBottles, beer: row.beerBottles }

const unlessEmpty = <One>(list: Array<One> | undefined) =>
  list?.length ? list : undefined

export const sleep = definePart<Infer<typeof home>, typeof rows>({
  toRows: ({ players, emptyUntil, trunk, change, paid, gnomes }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      energy: everyone.flatMap(({ userId, energy }) =>
        energy ? { userId, level: energy.level, measuredAt: energy.at } : [],
      ),
      lastSleep: everyone.flatMap(({ userId, slept }) =>
        slept ? { userId, startedAt: slept.from, endsAt: slept.to } : [],
      ),
      skippedTime: everyone.flatMap(({ userId, skippedMs }) =>
        skippedMs === undefined ? [] : { userId, skippedMs },
      ),
      gifts: withoutEmpty(
        everyone.map(({ userId, found, pile }) => ({
          userId,
          foundNumbers: unlessEmpty(found),
          giftNames: unlessEmpty(pile),
        })),
      ),
      habit: everyone.flatMap(({ userId, habits = {} }) =>
        Object.entries(habits).map(([name, isOn]) => ({ userId, name, isOn })),
      ),
      sleepwalk: everyone.flatMap(({ userId, night }) =>
        night ? { userId, startedAt: night.at, jobs: night.jobs } : [],
      ),
      bottleBag: withoutEmpty(
        everyone.map(({ userId, bag }) => ({ userId, ...bottlesIn(bag) })),
      ),
      bottleTrunk: bottlesIn(trunk),
      emptyBottleSpot: Object.entries(emptyUntil ?? {}).map(
        ([name, endsAt]) => ({ name, endsAt }),
      ),
      bottleMachine: {
        changeCents: change,
        paidSince: paid?.from,
        paidCents: paid?.cents,
      },
      bedsideGnomes: gnomes === undefined ? undefined : { count: gnomes },
    }
  },
  fromRows: ({
    energy,
    lastSleep,
    skippedTime,
    gifts: sleepGifts,
    habit: sleepHabit,
    sleepwalk,
    bottleBag,
    bottleTrunk: [trunk],
    emptyBottleSpot,
    bottleMachine: [machine],
    bedsideGnomes: [gnomes],
  }) => ({
    players: forEachUser(
      [
        energy,
        lastSleep,
        skippedTime,
        sleepGifts,
        sleepHabit,
        sleepwalk,
        bottleBag,
      ],
      (isTheirs) => {
        const left = energy.find(isTheirs)
        const slept = lastSleep.find(isTheirs)
        const gifts = sleepGifts.find(isTheirs)
        const habits = sleepHabit.filter(isTheirs)
        const night = sleepwalk.find(isTheirs)
        return {
          energy: left && { level: left.level, at: left.measuredAt },
          bag: bagOf(bottleBag.find(isTheirs)),
          found: gifts?.foundNumbers,
          pile: gifts?.giftNames,
          slept: slept && { from: slept.startedAt, to: slept.endsAt },
          skippedMs: skippedTime.find(isTheirs)?.skippedMs,
          habits:
            habits.length === 0
              ? undefined
              : Object.fromEntries(
                  habits.map(({ name, isOn }) => [name, isOn]),
                ),
          night: night && { at: night.startedAt, jobs: night.jobs },
        }
      },
    ),
    emptyUntil: Object.fromEntries(
      emptyBottleSpot.map(({ name, endsAt }) => [name, endsAt]),
    ),
    trunk: bagOf(trunk),
    change: machine?.changeCents,
    paid:
      machine?.paidSince === undefined
        ? undefined
        : { from: machine.paidSince, cents: machine.paidCents ?? 0 },
    gnomes: gnomes?.count,
  }),
})
