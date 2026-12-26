import type { Doc, Id } from '../../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../../_generated/server'
import { PARTS } from './index.ts'
import type { PartName } from './index.ts'
import type { Part } from './part.ts'

type Household = Doc<'households'>
type HouseholdId = Id<'households'>
type Row = Doc<'activities'>
type NewRow = { kind: string } & Record<string, unknown>
type Changes = Record<string, unknown>
type Reader = Pick<QueryCtx['db'], 'get' | 'query'>
type Writer = MutationCtx['db']

const CHANGE_WITHOUT_THE_HOME = ['bedtime', 'online'] as const
const parts = Object.entries(PARTS) as Array<[PartName, Part]>
const kindsOf = ({ kinds }: Part) => Object.keys(kinds)

async function rowsOf(
  db: Reader,
  householdId: HouseholdId,
): Promise<Array<Row>> {
  const between = await Promise.all(
    [undefined, ...CHANGE_WITHOUT_THE_HOME].map((from, at) => {
      const to = CHANGE_WITHOUT_THE_HOME[at]
      return db
        .query('activities')
        .withIndex('by_householdId_and_kind_and_userId', (q) => {
          const home = q.eq('householdId', householdId)
          const after = from ? home.gt('kind', from) : home
          return to ? (after as typeof home).lt('kind', to) : after
        })
        .collect()
    }),
  )
  return between.flat()
}

const isOf = (part: Part) => (row: Row) => kindsOf(part).includes(row.kind)

export const fromRows = (part: Part, rows: ReadonlyArray<Row>): unknown =>
  part.fromRows(
    Object.fromEntries(
      kindsOf(part).map((kind) => [
        kind,
        rows.filter((row) => row.kind === kind),
      ]),
    ),
  )

const isWorthKeeping = (fields: object, row: object) =>
  Object.keys(fields).length === 0 ||
  Object.values(row).some((value) => value !== undefined)

export const toRows = (part: Part, value: unknown): Array<NewRow> =>
  value === undefined
    ? []
    : Object.entries(part.toRows(value)).flatMap(([kind, found]) =>
        [found ?? []]
          .flat()
          .filter((row) => isWorthKeeping(part.kinds[kind], row as object))
          .map((row) => ({ ...(row as object), kind })),
      )

const isMoved = (household: Household, name: PartName) =>
  household[name] === undefined ||
  (household.movedParts?.includes(name) ?? false)

function wholeOf(household: Household, rows: ReadonlyArray<Row>): Household {
  const moved = parts
    .filter(([name]) => isMoved(household, name))
    .map(([name, part]) => {
      const own = rows.filter(isOf(part))
      return [name, own.length > 0 ? fromRows(part, own) : undefined]
    })
  return { ...household, ...Object.fromEntries(moved) }
}

const contentOf = ({
  _id,
  _creationTime,
  householdId,
  ...content
}: Record<string, unknown>) =>
  JSON.stringify(
    Object.entries(content)
      .filter(([, value]) => value !== undefined)
      .sort(([one], [other]) => (one < other ? -1 : 1)),
  )

export function changesBetween(
  before: ReadonlyArray<Row>,
  after: ReadonlyArray<NewRow>,
) {
  const left = new Map(before.map((row) => [row._id, row]))
  const take = (fits: (row: Row) => boolean) => {
    const found = [...left.values()].find(fits)
    if (found) left.delete(found._id)
    return found
  }
  const changed = after.filter(
    (row) => !take((one) => contentOf(one) === contentOf(row)),
  )
  const added: Array<NewRow> = []
  const replaced: Array<[Id<'activities'>, NewRow]> = []
  for (const row of changed) {
    const old = take(
      (one) =>
        one.kind === row.kind &&
        ('userId' in one ? one.userId : undefined) === row.userId,
    )
    if (old) replaced.push([old._id, row])
    else added.push(row)
  }
  return { added, replaced, removed: [...left.keys()] }
}

async function storeRows(
  db: Writer,
  householdId: HouseholdId,
  before: ReadonlyArray<Row>,
  after: ReadonlyArray<NewRow>,
): Promise<void> {
  const { added, replaced, removed } = changesBetween(before, after)
  const full = (row: NewRow) => ({ ...row, householdId }) as never
  await Promise.all([
    ...removed.map((rowId) => db.delete('activities', rowId)),
    ...replaced.map(([rowId, row]) =>
      db.replace('activities', rowId, full(row)),
    ),
    ...added.map((row) => db.insert('activities', full(row))),
  ])
}

export function withParts<Db extends Reader>(db: Db) {
  const known = new Map<string, { household: Household; rows: Array<Row> }>()
  const writer = db as unknown as Writer
  const load = async (householdId: HouseholdId) => {
    const [household, rows] = await Promise.all([
      db.get('households', householdId),
      rowsOf(db, householdId),
    ])
    if (household) known.set(householdId, { household, rows })
    return household && { household, rows }
  }

  const get = async (table: string, id: string) => {
    if (table !== 'households') return await db.get(table as never, id as never)
    const found = await load(id as HouseholdId)
    return found && wholeOf(found.household, found.rows)
  }

  const patch = async (table: string, id: string, change: Changes) => {
    const changed = parts.filter(([name]) => name in change)
    if (table !== 'households' || changed.length === 0)
      return await writer.patch(table as never, id as never, change as never)
    const householdId = id as HouseholdId
    const found = known.get(id) ?? (await load(householdId))
    if (!found) throw new Error('This home is gone.')
    known.delete(id)
    const own = { ...change }
    const { household, rows } = found
    for (const [name, part] of changed) {
      delete own[name]
      await storeRows(
        writer,
        householdId,
        rows.filter(isOf(part)),
        toRows(part, change[name]),
      )
    }
    const moved = changed
      .map(([name]) => name)
      .filter((name) => !isMoved(household, name))
    if (moved.length > 0)
      own.movedParts = [...(household.movedParts ?? []), ...moved]
    if (Object.keys(own).length > 0)
      await writer.patch('households', householdId, own)
  }

  const replace = async (table: string, id: string, value: Changes) => {
    if (table !== 'households')
      return await writer.replace(table as never, id as never, value as never)
    const { movedParts, ...own } = value
    const householdId = id as HouseholdId
    const rows = await rowsOf(db, householdId)
    known.delete(id)
    for (const [name, part] of parts) {
      await storeRows(
        writer,
        householdId,
        rows.filter(isOf(part)),
        toRows(part, own[name]),
      )
      delete own[name]
    }
    await writer.replace('households', householdId, own as never)
  }

  const remove = async (table: string, id: string) => {
    known.delete(id)
    if (table === 'households')
      for (const { _id } of await rowsOf(db, id as HouseholdId))
        await writer.delete('activities', _id)
    await writer.delete(table as never, id as never)
  }

  return {
    db: { ...db, get, patch, replace, delete: remove } as unknown as Db,
    forget: () => known.clear(),
  }
}

const tidied = (value: unknown, forgets: ReadonlyArray<string>): unknown => {
  if (Array.isArray(value)) return value.map((one) => tidied(one, forgets))
  if (typeof value !== 'object' || value === null) return value
  const kept = Object.entries(value)
    .filter(([name]) => !forgets.includes(name))
    .map(([name, one]) => [name, tidied(one, forgets)] as const)
    .filter(
      ([, one]) =>
        one !== undefined &&
        !(typeof one === 'object' && one && Object.keys(one).length === 0),
    )
    .sort(([one], [other]) => (one < other ? -1 : 1))
  return Object.fromEntries(kept)
}

export const isSameValue = (
  one: unknown,
  other: unknown,
  forgets: ReadonlyArray<string> = [],
): boolean =>
  JSON.stringify(tidied(one ?? {}, forgets)) ===
  JSON.stringify(tidied(other ?? {}, forgets))

export const isWhollyMoved = (household: Household): boolean =>
  parts.every(([name]) => isMoved(household, name))

export async function moveParts(
  { db }: MutationCtx,
  household: Household,
): Promise<void> {
  const left = parts.filter(([name]) => !isMoved(household, name))
  if (left.length === 0) return
  for (const [name, part] of left) {
    const rows = toRows(part, household[name])
    const again = fromRows(part, rows as never)
    if (!isSameValue(household[name], again, part.forgets))
      throw new Error(`${name} of ${household._id} would change by moving.`)
    await storeRows(db, household._id, [], rows)
  }
  await db.patch('households', household._id, {
    movedParts: [
      ...(household.movedParts ?? []),
      ...left.map(([name]) => name),
    ],
  })
}

export async function gatherParts(
  { db }: MutationCtx,
  household: Household,
): Promise<void> {
  const rows = await rowsOf(db, household._id)
  const whole = wholeOf(household, rows)
  await db.patch('households', household._id, {
    ...Object.fromEntries(parts.map(([name]) => [name, whole[name]])),
    movedParts: undefined,
  })
  for (const row of rows)
    if (parts.some(([, part]) => isOf(part)(row)))
      await db.delete('activities', row._id)
}
