import type { Doc, TableNames } from '../_generated/dataModel'

export function select<
  Row extends Doc<TableNames>,
  const Fields extends ReadonlyArray<keyof Row>,
>(row: Row, fields: Fields): Pick<Row, Fields[number]> {
  return Object.fromEntries(
    Object.entries(row).filter(([field]) =>
      fields.includes(field as keyof Row),
    ),
  ) as Pick<Row, Fields[number]>
}

export function without<Value>(
  all: Record<string, Value> | undefined,
  key: string,
): Record<string, Value> {
  const { [key]: _gone, ...rest } = all ?? {}
  return rest
}
