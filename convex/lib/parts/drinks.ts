import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { home } from '../drinks.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const drinks = definePart<Infer<typeof home>>()({
  kinds: {
    drunkenness: {
      userId: v.id('users'),
      level: v.number(),
      measuredAt: v.number(),
    },
  },
  toRows: ({ players }) => ({
    drunkenness: ofUsers(players, ({ level, at }) => ({
      level,
      measuredAt: at,
    })),
  }),
  fromRows: ({ drunkenness }) => ({
    players: byUser(drunkenness, ({ level, measuredAt }) => ({
      level,
      at: measuredAt,
    })),
  }),
})
