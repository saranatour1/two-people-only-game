import { v } from 'convex/values'
import type {
  GenericId as Id,
  ObjectType,
  PropertyValidators,
  VObject,
} from 'convex/values'

type Kinds = Record<string, PropertyValidators>

const household = v.id('households')

type RowValidator<
  Kind extends string,
  Fields extends PropertyValidators,
> = VObject<
  { householdId: Id<'households'>; kind: Kind } & ObjectType<Fields>,
  PropertyValidators
>

type RowsOf<Parts> = {
  [Name in keyof Parts & string]: Parts[Name] extends infer K extends Kinds
    ? {
        [Kind in keyof K & string]: RowValidator<`${Name}.${Kind}`, K[Kind]>
      }[keyof K & string]
    : never
}[keyof Parts & string]

export const rowsOf = <Parts extends Record<string, Kinds>>(parts: Parts) =>
  Object.entries(parts).flatMap(([name, kinds]) =>
    Object.entries(kinds).map(([kind, fields]) =>
      v.object({
        householdId: household,
        kind: v.literal(`${name}.${kind}`),
        ...fields,
      }),
    ),
  ) as unknown as Array<RowsOf<Parts>>
