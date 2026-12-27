import type { players as rows } from '../rows/players.ts'
import type { Players } from '../condition.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

export const players = definePart<Players, typeof rows>({
  forgets: ['shiftEndsAt'],
  toRows: (all) => ({
    condition: withoutEmpty(
      ofUsers(all, (player) => ({
        health: player.health,
        asleepSince: player.asleepSince,
        collapsedAt: player.downAt,
        hospitalEndsAt: player.hospitalUntil,
        deathEndsAt: player.deadUntil,
        jailEndsAt: player.jailUntil,
      })),
    ),
    food: ofUsers(all, (player) => player).flatMap(({ userId, food }) =>
      food ? [{ userId, level: food.level, measuredAt: food.at }] : [],
    ),
    offence: ofUsers(all, (player) => player).flatMap(
      ({ userId, offences = [] }) =>
        offences.map(({ kind, at }, position) => ({
          userId,
          name: kind,
          happenedAt: at,
          position,
        })),
    ),
  }),
  fromRows: ({ condition, food, offence }) =>
    forEachUser([condition, food, offence], (isTheirs) => {
      const times = condition.find(isTheirs)
      const eaten = food.find(isTheirs)
      return {
        health: times?.health,
        food: eaten && { level: eaten.level, at: eaten.measuredAt },
        asleepSince: times?.asleepSince,
        downAt: times?.collapsedAt,
        hospitalUntil: times?.hospitalEndsAt,
        deadUntil: times?.deathEndsAt,
        jailUntil: times?.jailEndsAt,
        offences: offence
          .filter(isTheirs)
          .sort((one, other) => one.position - other.position)
          .map(({ name, happenedAt }) => ({ kind: name, at: happenedAt })),
      }
    }),
})
