import type { visits as rows } from '../rows/visits.ts'
import type { Visits } from '../visits.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const visits = definePart<Visits, typeof rows>({
  toRows: ({ knock, guests = [], rang, out }) => ({
    knockByNeighbours: knock && {
      neighbourHouseholdId: knock.householdId,
      neighbourFlat: knock.flat,
      happenedAt: knock.at,
    },
    guest: guests.map(({ userId, householdId, flat }, position) => ({
      userId,
      neighbourHouseholdId: householdId,
      neighbourFlat: flat,
      position,
    })),
    rangAtNeighbours: rang && {
      neighbourFlat: rang.flat,
      happenedAt: rang.at,
    },
    toNeighbours: ofUsers(out, ({ householdId, flat, at }) => ({
      neighbourHouseholdId: householdId,
      neighbourFlat: flat,
      happenedAt: at,
    })),
  }),
  fromRows: ({
    knockByNeighbours: [knock],
    guest,
    rangAtNeighbours: [rang],
    toNeighbours: visitToNeighbours,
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
    })),
    rang: rang && { flat: rang.neighbourFlat, at: rang.happenedAt },
    out: byUser(
      visitToNeighbours,
      ({ neighbourHouseholdId, neighbourFlat, happenedAt }) => ({
        householdId: neighbourHouseholdId,
        flat: neighbourFlat,
        at: happenedAt,
      }),
    ),
  }),
})
