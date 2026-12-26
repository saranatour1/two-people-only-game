import { v } from 'convex/values'
import type { Home } from '../heidepark.ts'
import { definePart } from './part.ts'

export const heidepark = definePart<Home>()({
  kinds: {
    rollerCoasterRide: {
      userId: v.optional(v.id('users')),
      happenedAt: v.optional(v.number()),
      toldAt: v.optional(v.number()),
    },
  },
  toRows: ({ last, toldAt }) => ({
    rollerCoasterRide: { userId: last?.by, happenedAt: last?.at, toldAt },
  }),
  fromRows: ({ rollerCoasterRide: [ride] }) => ({
    last:
      ride?.userId === undefined
        ? undefined
        : { by: ride.userId, at: ride.happenedAt ?? 0 },
    toldAt: ride?.toldAt,
  }),
})
