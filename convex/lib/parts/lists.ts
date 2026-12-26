import type { GenericId as Id } from 'convex/values'
import { byUser } from './part.ts'

export const inOrder = <Row extends { position: number }>(
  rows: ReadonlyArray<Row>,
): Array<Row> => [...rows].sort((one, other) => one.position - other.position)

export const countRows = (counts: Record<string, number> = {}) =>
  Object.entries(counts).map(([itemId, count]) => ({ itemId, count }))

export const countsFrom = (
  rows: ReadonlyArray<{ itemId: string; count: number }>,
): Record<string, number> =>
  Object.fromEntries(rows.map(({ itemId, count }) => [itemId, count]))

export const byEachUser = <Value>(
  rows: ReadonlyArray<{ userId: Id<'users'> }>,
  valueOf: (userId: Id<'users'>) => Value,
): Record<Id<'users'>, Value> => byUser(rows, ({ userId }) => valueOf(userId))
