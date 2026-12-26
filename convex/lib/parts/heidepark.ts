import type { heidepark as rows } from '../rows/heidepark.ts'
import type { Home } from '../heidepark.ts'
import { definePart } from './part.ts'

export const heidepark = definePart<Home, typeof rows>({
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
