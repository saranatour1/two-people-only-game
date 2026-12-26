import type { Doc, Id } from '../../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../../_generated/server'
import { PARTS } from './index.ts'
import type { PartName } from './index.ts'
import type { Part } from './part.ts'
import {
  TABLES,
  inTheirOrder,
  isWide,
  join,
  split,
  tablesOf,
} from './tables.ts'
import type { Placed, Row, TableName } from './tables.ts'

type Household = Doc<'households'>
type HouseholdId = Id<'households'>
type NewRow = Row
type Changes = Record<string, unknown>
type Reader = Pick<QueryCtx['db'], 'get' | 'query'>
type Writer = MutationCtx['db']

const CHANGE_WITHOUT_THE_HOME = ['bedtime', 'online', 'onlineCheck'] as const
const INDEXES = {
  activities: 'by_householdId_and_kind_and_userId',
  levels: 'by_householdId_and_name_and_userId',
  items: 'by_householdId_and_place_and_userId',
  notes: 'by_householdId_and_topic_and_userId',
  coordinates: 'by_householdId_and_thing',
} as const satisfies Record<TableName, string>
const TABLE_NAMES = Object.keys(TABLES) as Array<TableName>
const parts = Object.entries(PARTS) as Array<[PartName, Part]>
const PART_NAMES = parts.map(([name]) => name)

async function rowsBetween(
  db: Reader,
  table: TableName,
  householdId: HouseholdId,
  from: string | undefined,
  to: string | undefined,
): Promise<Array<Placed>> {
  const field = TABLES[table]
  const rows = await db
    .query(table as 'activities')
    .withIndex(INDEXES[table] as (typeof INDEXES)['activities'], (q) => {
      const home = q.eq('householdId', householdId)
      const after = from ? home.gt(field as 'kind', from as never) : home
      return to
        ? (after as typeof home).lt(field as 'kind', to as never)
        : after
    })
    .collect()
  const found = table === 'coordinates' ? inTheirOrder(rows) : rows
  return found.map((row) => ({ table, row }))
}

async function rowsOfHome(
  db: Reader,
  householdId: HouseholdId,
): Promise<Array<Placed>> {
  const between = await Promise.all([
    ...[undefined, ...CHANGE_WITHOUT_THE_HOME].map((from, at) =>
      rowsBetween(
        db,
        'activities',
        householdId,
        from,
        CHANGE_WITHOUT_THE_HOME[at],
      ),
    ),
    ...TABLE_NAMES.filter((table) => table !== 'activities').map((table) =>
      rowsBetween(db, table, householdId, undefined, undefined),
    ),
  ])
  return between.flat()
}

const rowsOfPart = async (
  db: Reader,
  householdId: HouseholdId,
  name: PartName,
): Promise<Array<Placed>> => {
  const found = await Promise.all(
    tablesOf(name).map((table) =>
      rowsBetween(db, table, householdId, `${name}.`, `${name}/`),
    ),
  )
  return found.flat()
}

const isOf =
  (name: PartName) =>
  ({ table, row }: Placed) =>
    row[TABLES[table]].startsWith(`${name}.`)

export const fromRows = (name: PartName, rows: ReadonlyArray<Row>): unknown => {
  const { fromRows: from } = PARTS[name] as Part
  return from(
    new Proxy({} as Parameters<typeof from>[0], {
      get: (_, kind) =>
        rows.filter((row) => row.kind === `${name}.${String(kind)}`),
    }),
  )
}

const isWorthKeeping = (row: object) =>
  Object.keys(row).length === 0 ||
  Object.values(row).some((value) => value !== undefined)

export function toRows(name: PartName, value: unknown): Array<NewRow> {
  if (value === undefined) return []
  const { toRows: to } = PARTS[name] as Part
  return Object.entries(to(value)).flatMap(([kind, found]) =>
    [found ?? []]
      .flat()
      .filter((row) => isWorthKeeping(row as object))
      .map((row) => ({ ...(row as object), kind: `${name}.${kind}` })),
  )
}

const isMoved = (household: Household, name: PartName) =>
  household[name] === undefined ||
  (household.movedParts?.includes(name) ?? false)

const partOf = (
  household: Household,
  name: PartName,
  rows: ReadonlyArray<Placed>,
): unknown => {
  if (!isMoved(household, name)) return household[name]
  const own = rows.filter(isOf(name))
  if (own.length === 0) return undefined
  const whole = own.some(isWide) ? own.map(({ row }) => row) : join(name, own)
  return fromRows(name, whole)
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
  after: ReadonlyArray<Row>,
  field: string,
) {
  const left = new Map<string, Row>(before.map((row) => [row._id, row]))
  const take = (fits: (row: Row) => boolean) => {
    const found = [...left.values()].find(fits)
    if (found) left.delete(found._id)
    return found
  }
  const changed = after.filter(
    (row) => !take((one) => contentOf(one) === contentOf(row)),
  )
  const added: Array<Row> = []
  const replaced: Array<[string, Row]> = []
  for (const row of changed) {
    const old = take(
      (one) => one[field] === row[field] && one.userId === row.userId,
    )
    if (old) replaced.push([old._id, row])
    else added.push(row)
  }
  return { added, replaced, removed: [...left.keys()] }
}

async function storeRows(
  db: Writer,
  householdId: HouseholdId,
  before: ReadonlyArray<Placed>,
  after: ReadonlyArray<Placed>,
): Promise<void> {
  const inTable = (rows: ReadonlyArray<Placed>, table: TableName) =>
    rows.filter((one) => one.table === table).map(({ row }) => row)
  await Promise.all(
    TABLE_NAMES.flatMap((table) => {
      const full = ({ position, ...row }: Row) =>
        ({
          ...row,
          householdId,
          ...(table !== 'coordinates' && { position }),
        }) as never
      const { added, replaced, removed } = changesBetween(
        inTable(before, table),
        inTable(after, table),
        TABLES[table],
      )
      return [
        ...removed.map((rowId) => db.delete(table, rowId as never)),
        ...replaced.map(([rowId, row]) =>
          db.replace(table, rowId as never, full(row)),
        ),
        ...added.map((row) => db.insert(table, full(row))),
      ]
    }),
  )
}

const placedRows = (name: PartName, value: unknown) =>
  split(name, toRows(name, value))

const withoutParts = (household: Changes): Changes =>
  Object.fromEntries(
    Object.entries(household).filter(
      ([name]) =>
        name !== 'movedParts' && !PART_NAMES.includes(name as PartName),
    ),
  )

export const keyOfPart = (householdId: HouseholdId, name: PartName) =>
  `${householdId}/${name}`

const partAt = (key: string) => key.split('/') as [HouseholdId, PartName]

export function withParts<Db extends Reader>(db: Db) {
  const homes = new Map<string, Household | null>()
  const wholeHomes = new Map<string, Promise<Array<Placed>>>()
  const known = new Map<string, Array<Placed>>()
  const writer = db as unknown as Writer

  const homeAt = async (householdId: HouseholdId) => {
    const kept = homes.get(householdId)
    if (kept !== undefined) return kept
    const household = await db.get('households', householdId)
    homes.set(householdId, household)
    return household
  }

  const rowsAt = async (key: string) => {
    const [householdId, name] = partAt(key)
    const kept = known.get(key)
    if (kept) return kept
    const whole = wholeHomes.get(householdId)
    const rows = whole
      ? (await whole).filter(isOf(name))
      : await rowsOfPart(db, householdId, name)
    known.set(key, rows)
    return rows
  }

  const get = async (table: string, id: string) => {
    if (table === 'households') {
      homes.delete(id)
      const household = await homeAt(id as HouseholdId)
      return household && withoutParts(household)
    }
    if (table === 'wholeHomes') {
      const rows = rowsOfHome(db, partAt(id)[0])
      wholeHomes.set(partAt(id)[0], rows)
      await rows
      return null
    }
    if (table !== 'parts') return await db.get(table as never, id as never)
    const [householdId, name] = partAt(id)
    const household = await homeAt(householdId)
    if (!household) return null
    const rows = isMoved(household, name) ? await rowsAt(id) : []
    return { value: partOf(household, name, rows) }
  }

  const patchPart = async (key: string, value: unknown) => {
    const [householdId, name] = partAt(key)
    if (!(await homeAt(householdId))) throw new Error('This home is gone.')
    const rows = await rowsAt(key)
    known.delete(key)
    wholeHomes.delete(householdId)
    const household = homes.get(householdId)!
    const isOld = !isMoved(household, name)
    const movedParts = [...(household.movedParts ?? []), name]
    if (isOld) homes.set(householdId, { ...household, movedParts })
    await Promise.all([
      storeRows(writer, householdId, rows, placedRows(name, value)),
      isOld && writer.patch('households', householdId, { movedParts }),
    ])
  }

  const patch = async (table: string, id: string, change: Changes) =>
    table === 'parts'
      ? await patchPart(id, change.value)
      : await writer.patch(table as never, id as never, change as never)

  const forget = () => {
    homes.clear()
    wholeHomes.clear()
    known.clear()
  }

  const replace = async (table: string, id: string, value: Changes) => {
    if (table !== 'households')
      return await writer.replace(table as never, id as never, value as never)
    forget()
    const householdId = id as HouseholdId
    const rows = await rowsOfHome(db, householdId)
    await writer.replace(
      'households',
      householdId,
      withoutParts(value) as never,
    )
    for (const name of PART_NAMES)
      await storeRows(
        writer,
        householdId,
        rows.filter(isOf(name)),
        placedRows(name, value[name]),
      )
  }

  const remove = async (table: string, id: string) => {
    if (table === 'households') {
      forget()
      for (const { table: own, row } of await rowsOfHome(db, id as HouseholdId))
        await writer.delete(own, row._id)
    }
    await writer.delete(table as never, id as never)
  }

  return {
    db: { ...db, get, patch, replace, delete: remove } as unknown as Db,
    forget,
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
  PART_NAMES.every((name) => isMoved(household, name))

async function storeSplit(
  db: Writer,
  household: Household,
  name: PartName,
  stored: ReadonlyArray<Placed>,
): Promise<void> {
  const value = partOf(household, name, stored)
  const rows = placedRows(name, value)
  const { forgets }: Part = PARTS[name]
  if (!isSameValue(value, fromRows(name, join(name, rows)), forgets))
    throw new Error(`${name} of ${household._id} would change by moving.`)
  await storeRows(db, household._id, stored.filter(isOf(name)), rows)
}

export async function splitRowsOf(
  { db }: MutationCtx,
  householdId: HouseholdId,
): Promise<void> {
  const stored = await rowsOfHome(db, householdId)
  const allMoved = {
    _id: householdId,
    movedParts: PART_NAMES,
  } as Partial<Household> as Household
  for (const name of PART_NAMES)
    if (stored.some((one) => isOf(name)(one) && isWide(one)))
      await storeSplit(db, allMoved, name, stored)
}

export async function moveParts(
  { db }: MutationCtx,
  household: Household,
): Promise<void> {
  const stored = await rowsOfHome(db, household._id)
  const isOld = (name: PartName) => !isMoved(household, name)
  const isToSplit = (name: PartName) =>
    stored.some((one) => isOf(name)(one) && isWide(one))
  const left = PART_NAMES.filter((name) => isOld(name) || isToSplit(name))
  if (left.length === 0) return
  for (const name of left) await storeSplit(db, household, name, stored)
  const movedParts = [
    ...(household.movedParts ?? []),
    ...left.filter((name) => isOld(name)),
  ]
  await db.patch('households', household._id, { movedParts })
}

export async function gatherParts(
  { db }: MutationCtx,
  household: Household,
): Promise<void> {
  const rows = await rowsOfHome(db, household._id)
  await db.patch('households', household._id, {
    ...Object.fromEntries(
      PART_NAMES.map((name) => [name, partOf(household, name, rows)]),
    ),
    movedParts: undefined,
  })
  for (const one of rows)
    if (PART_NAMES.some((name) => isOf(name)(one)))
      await db.delete(one.table, one.row._id)
}
