import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

type Before = Record<string, unknown>
type Homes = Map<Id<'households'>, Before>
type Db = Pick<MutationCtx, 'db'>

const changed = new WeakMap<object, Homes>()

export const noteChangesOf = ({ db }: Db): void => {
  changed.set(db, new Map())
}

export const isNotingChanges = ({ db }: Db): boolean => changed.has(db)

export function noteChange(
  { db }: Db,
  householdId: Id<'households'>,
  before: Before,
): void {
  const homes = changed.get(db)
  homes?.set(householdId, { ...before, ...homes.get(householdId) })
}

export function takeChanges({ db }: Db): Array<[Id<'households'>, Before]> {
  const homes = changed.get(db) ?? new Map()
  const taken = [...homes]
  homes.clear()
  return taken
}
