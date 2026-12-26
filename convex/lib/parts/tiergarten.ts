import type { tiergarten as rows } from '../rows/tiergarten.ts'
import type { Infer } from 'convex/values'
import type { home } from '../tiergarten.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const tiergarten = definePart<Infer<typeof home>, typeof rows>({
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
