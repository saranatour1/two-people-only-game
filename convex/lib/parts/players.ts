import { v } from 'convex/values'
import type { Players } from '../condition.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

const user = { userId: v.id('users') }

export const players = definePart<Players>()({
  kinds: {
    condition: {
      ...user,
      health: v.optional(v.number()),
      asleepSince: v.optional(v.number()),
      shiftEndsAt: v.optional(v.number()),
      collapsedAt: v.optional(v.number()),
      hospitalEndsAt: v.optional(v.number()),
      deathEndsAt: v.optional(v.number()),
      jailEndsAt: v.optional(v.number()),
    },
    offence: {
      ...user,
      name: v.string(),
      happenedAt: v.number(),
      position: v.number(),
    },
  },
  toRows: (all) => ({
    condition: withoutEmpty(
      ofUsers(all, (player) => ({
        health: player.health,
        asleepSince: player.asleepSince,
        shiftEndsAt: player.shiftEndsAt,
        collapsedAt: player.downAt,
        hospitalEndsAt: player.hospitalUntil,
        deathEndsAt: player.deadUntil,
        jailEndsAt: player.jailUntil,
      })),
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
  fromRows: ({ condition, offence }) =>
    forEachUser([condition, offence], (isTheirs) => {
      const times = condition.find(isTheirs)
      return {
        health: times?.health,
        asleepSince: times?.asleepSince,
        shiftEndsAt: times?.shiftEndsAt,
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
