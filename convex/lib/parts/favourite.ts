import type { favourite as rows } from '../rows/favourite.ts'
import type { GenericId } from 'convex/values'
import type { Deeds, Favourite, Pick } from '../favourite.ts'
import { byEachUser } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

type UserId = GenericId<'users'>
type DeedRow = { userId: UserId; name: string; count: number }

const deedRows = (deeds: Record<UserId, Deeds> | undefined): Array<DeedRow> =>
  ofUsers(deeds, (done) => ({ done })).flatMap(({ userId, done }) =>
    Object.entries(done).map(([name, count]) => ({ userId, name, count })),
  )

const deedsFrom = (
  rows: ReadonlyArray<DeedRow>,
  users: ReadonlyArray<{ userId: UserId }> = rows,
): Record<UserId, Deeds> =>
  byEachUser(users, (id) =>
    Object.fromEntries(
      rows
        .filter(({ userId }) => userId === id)
        .map(({ name, count }) => [name, count]),
    ),
  )

const whyFrom = ({
  reason,
  reasonUserId,
  reasonDeed,
}: {
  reason: Pick['why']['kind']
  reasonUserId?: UserId
  reasonDeed?: string
}): Pick['why'] =>
  reason !== 'deed'
    ? { kind: reason }
    : reasonUserId === undefined || reasonDeed === undefined
      ? { kind: 'mood' }
      : { kind: 'deed', by: reasonUserId, deed: reasonDeed }

export const favourite = definePart<Favourite, typeof rows>({
  toRows: ({
    met,
    wish,
    deeds,
    pickingUntil,
    last,
    streak,
    wins,
    arrived = [],
  }) => ({
    evening: {
      wishesGranted: met,
      wish: wish?.kind,
      wishFrom: wish?.from,
      choosingEndsAt: pickingUntil,
      winsInARow: streak,
    },
    deedForPet: deedRows(deeds),
    lapPick: last && {
      userId: last.winner,
      loserUserId: ofUsers(last.deeds, () => ({})).find(
        ({ userId }) => userId !== last.winner,
      )?.userId,
      happenedAt: last.at,
      reason: last.why.kind,
      ...(last.why.kind === 'deed' && {
        reasonUserId: last.why.by,
        reasonDeed: last.why.deed,
      }),
      brings: last.brings,
    },
    deedBeforeLapPick: deedRows(last?.deeds),
    lapWins: ofUsers(wins, (count) => ({ count })),
    arrival: arrived.map((name) => ({ name })),
  }),
  fromRows: ({
    evening: [evening],
    deedForPet,
    lapPick: [pick],
    deedBeforeLapPick,
    lapWins,
    arrival,
  }) => ({
    met: evening?.wishesGranted,
    wish: evening?.wish && {
      kind: evening.wish,
      from: evening.wishFrom ?? 0,
    },
    deeds: deedsFrom(deedForPet),
    pickingUntil: evening?.choosingEndsAt,
    last: pick && {
      winner: pick.userId,
      at: pick.happenedAt,
      why: whyFrom(pick),
      deeds: deedsFrom(deedBeforeLapPick, [
        pick,
        ...(pick.loserUserId ? [{ userId: pick.loserUserId }] : []),
        ...deedBeforeLapPick,
      ]),
      brings: pick.brings,
    },
    streak: evening?.winsInARow,
    wins: byUser(lapWins, ({ count }) => count),
    arrived: arrival.map(({ name }) => name),
  }),
})
