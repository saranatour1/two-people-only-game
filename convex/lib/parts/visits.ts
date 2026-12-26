import type { visits as rows } from '../rows/visits.ts'
import type { Visits } from '../visits.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const visits = definePart<Visits, typeof rows>({
  toRows: ({ knock, guests = [], rang }) => ({
    knockByNeighbours: knock && {
      neighbourHouseholdId: knock.householdId,
      neighbourFlat: knock.flat,
      happenedAt: knock.at,
    },
    guest: guests.map(({ userId, householdId, flat, at }, position) => ({
      userId,
      neighbourHouseholdId: householdId,
      neighbourFlat: flat,
      happenedAt: at,
      position,
    })),
    rangAtNeighbours: rang && {
      neighbourFlat: rang.flat,
      happenedAt: rang.at,
    },
    toNeighbours: undefined,
  }),
  fromRows: ({
    knockByNeighbours: [knock],
    guest,
    rangAtNeighbours: [rang],
  }) => ({
    knock: knock && {
      householdId: knock.neighbourHouseholdId,
      flat: knock.neighbourFlat,
      at: knock.happenedAt,
    },
    guests: inOrder(guest).map((one) => ({
      userId: one.userId,
      householdId: one.neighbourHouseholdId,
      flat: one.neighbourFlat,
      at: one.happenedAt,
    })),
    rang: rang && { flat: rang.neighbourFlat, at: rang.happenedAt },
  }),
})
