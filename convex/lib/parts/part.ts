import { v } from 'convex/values'
import type {
  GenericId as Id,
  ObjectType,
  PropertyValidators,
  VObject,
} from 'convex/values'

type Kinds = Record<string, PropertyValidators>
type Read<Fields extends PropertyValidators> = ObjectType<Fields> & {
  _creationTime: number
}

export type Part<Value = any, K extends Kinds = any> = {
  kinds: K
  toRows: (value: Value) => {
    [Kind in keyof K]:
      ObjectType<K[Kind]> | undefined | Array<ObjectType<K[Kind]>>
  }
  fromRows: (rows: { [Kind in keyof K]: Array<Read<K[Kind]>> }) => Value
  forgets?: ReadonlyArray<string>
}

export const definePart =
  <Value>() =>
  <const K extends Kinds>(part: Part<Value, K>) =>
    part

export const byUser = <Row extends { userId: Id<'users'> }, Value>(
  rows: ReadonlyArray<Row>,
  valueOf: (row: Row) => Value,
): Record<Id<'users'>, Value> =>
  Object.fromEntries(rows.map((row) => [row.userId, valueOf(row)]))

export const ofUsers = <Value, Row extends object>(
  values: Record<Id<'users'>, Value> | undefined,
  rowOf: (value: Value) => Row,
): Array<Row & { userId: Id<'users'> }> =>
  Object.entries(values ?? {}).map(([userId, value]) => ({
    userId: userId as Id<'users'>,
    ...rowOf(value as Value),
  }))

const household = v.id('households')

type RowValidator<
  Kind extends string,
  Fields extends PropertyValidators,
> = VObject<
  { householdId: Id<'households'>; kind: Kind } & ObjectType<Fields>,
  PropertyValidators
>

type RowsOf<Parts> = {
  [Name in keyof Parts & string]: Parts[Name] extends {
    kinds: infer K extends Kinds
  }
    ? {
        [Kind in keyof K & string]: RowValidator<`${Name}.${Kind}`, K[Kind]>
      }[keyof K & string]
    : never
}[keyof Parts & string]

export const rowsOf = <Parts extends Record<string, { kinds: Kinds }>>(
  parts: Parts,
) =>
  Object.entries(parts).flatMap(([name, { kinds }]) =>
    Object.entries(kinds).map(([kind, fields]) =>
      v.object({
        householdId: household,
        kind: v.literal(`${name}.${kind}`),
        ...fields,
      }),
    ),
  ) as unknown as Array<RowsOf<Parts>>
