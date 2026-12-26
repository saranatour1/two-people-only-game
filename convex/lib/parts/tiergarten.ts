import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { home } from '../tiergarten.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const tiergarten = definePart<Infer<typeof home>>()({
  kinds: {
    benchRest: {
      userId: v.id('users'),
      minutes: v.number(),
      measuredAt: v.number(),
    },
  },
  toRows: ({ rests }) => ({
    benchRest: ofUsers(rests, ({ minutes, at }) => ({
      minutes,
      measuredAt: at,
    })),
  }),
  fromRows: ({ benchRest }) => ({
    rests: byUser(benchRest, ({ minutes, measuredAt }) => ({
      minutes,
      at: measuredAt,
    })),
  }),
})
