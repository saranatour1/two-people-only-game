import type { GenericId as Id } from 'convex/values'

type OfUser = { userId: Id<'users'> }

export const forEachUser = <Value>(
  kinds: ReadonlyArray<ReadonlyArray<OfUser>>,
  valueOf: (isTheirs: (row: OfUser) => boolean) => Value,
): Record<Id<'users'>, Value> =>
  Object.fromEntries(
    kinds
      .flat()
      .map(({ userId }) => [userId, valueOf((row) => row.userId === userId)]),
  )

export const withoutEmpty = <Row extends OfUser>(
  rows: ReadonlyArray<Row>,
): Array<Row> =>
  rows.filter((row) =>
    Object.entries(row).some(
      ([name, value]) => name !== 'userId' && value !== undefined,
    ),
  )
