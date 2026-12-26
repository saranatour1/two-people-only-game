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
const PART_NAMES = parts.map(([name]) => name)

async function rowsBetween(
  db: Reader,
  householdId: HouseholdId,
  from: string | undefined,
  to: string | undefined,
): Promise<Array<Row>> {
  return await db
    .query('activities')
    .withIndex('by_householdId_and_kind_and_userId', (q) => {
      const home = q.eq('householdId', householdId)
      const after = from ? home.gt('kind', from as Row['kind']) : home
      return to ? (after as typeof home).lt('kind', to as Row['kind']) : after
    })
    .collect()
}

async function rowsOfHome(
  db: Reader,
  householdId: HouseholdId,
): Promise<Array<Row>> {
  const between = await Promise.all(
    [undefined, ...CHANGE_WITHOUT_THE_HOME].map((from, at) =>
      rowsBetween(db, householdId, from, CHANGE_WITHOUT_THE_HOME[at]),
    ),
  )
  return between.flat()
}

const rowsOfPart = async (
  db: Reader,
  householdId: HouseholdId,
  name: PartName,
) => await rowsBetween(db, householdId, `${name}.`, `${name}/`)

const isOf = (name: PartName) => (row: Row) => row.kind.startsWith(`${name}.`)

export const fromRows = (name: PartName, rows: ReadonlyArray<Row>): unknown => {
  const { fromRows: from } = PARTS[name] as Part
  return from(
    new Proxy({} as Record<string, Array<Row>>, {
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
  rows: ReadonlyArray<Row>,
): unknown => {
  if (!isMoved(household, name)) return household[name]
  const own = rows.filter(isOf(name))
  if (own.length > 0) return fromRows(name, own)
  const { empty }: Part = PARTS[name]
  return empty?.()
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

const withoutParts = (household: Changes): Changes =>
  Object.fromEntries(
    Object.entries(household).filter(
      ([name]) =>
        name !== 'movedParts' &&
        name !== 'residents' &&
        !PART_NAMES.includes(name as PartName),
    ),
  )

export const keyOfPart = (householdId: HouseholdId, name: PartName) =>
  `${householdId}/${name}`

const partAt = (key: string) => key.split('/') as [HouseholdId, PartName]

export function withParts<Db extends Reader>(db: Db) {
  const homes = new Map<string, Household | null>()
  const homesOnTheWay = new Map<string, Promise<Household | null>>()
  const wholeHomes = new Map<string, Promise<Array<Row>>>()
  const known = new Map<string, Array<Row>>()
  const writer = db as unknown as Writer

  const homeAt = async (householdId: HouseholdId) => {
    const kept = homes.get(householdId)
    if (kept !== undefined) return kept
    const onTheWay =
      homesOnTheWay.get(householdId) ?? db.get('households', householdId)
    homesOnTheWay.set(householdId, onTheWay)
    const household = await onTheWay
    if (homesOnTheWay.get(householdId) === onTheWay) {
      homesOnTheWay.delete(householdId)
      homes.set(householdId, household)
    }
    return homes.get(householdId) ?? household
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
      homesOnTheWay.delete(id)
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
    const found = await homeAt(householdId)
    if (!found) throw new Error('This home is gone.')
    const rows = await rowsAt(key)
    known.delete(key)
    wholeHomes.delete(householdId)
    const household = homes.get(householdId) ?? found
    const isOld = !isMoved(household, name)
    const movedParts = [...(household.movedParts ?? []), name]
    if (isOld) homes.set(householdId, { ...household, movedParts })
    await Promise.all([
      storeRows(writer, householdId, rows, toRows(name, value)),
      isOld && writer.patch('households', householdId, { movedParts }),
    ])
  }

  const patch = async (table: string, id: string, change: Changes) =>
    table === 'parts'
      ? await patchPart(id, change.value)
      : await writer.patch(table as never, id as never, change as never)

  const forget = () => {
    homes.clear()
    homesOnTheWay.clear()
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
        toRows(name, value[name]),
      )
  }

  const insert = async (table: string, value: Changes) => {
    if (table !== 'households')
      return await writer.insert(table as never, value as never)
    const householdId = await writer.insert(
      'households',
      withoutParts(value) as never,
    )
    for (const name of PART_NAMES)
      await storeRows(writer, householdId, [], toRows(name, value[name]))
    return householdId
  }

  const remove = async (table: string, id: string) => {
    if (table === 'households') {
      forget()
      for (const { _id } of await rowsOfHome(db, id as HouseholdId))
        await writer.delete('activities', _id)
    }
    await writer.delete(table as never, id as never)
  }

  return {
    db: { ...db, get, insert, patch, replace, delete: remove } as unknown as Db,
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

export async function moveParts(
  { db }: MutationCtx,
  household: Household,
): Promise<void> {
  const left = PART_NAMES.filter((name) => !isMoved(household, name))
  if (left.length === 0) return
  for (const name of left) {
    const rows = toRows(name, household[name])
    const again = fromRows(name, rows as never)
    const { forgets }: Part = PARTS[name]
    if (!isSameValue(household[name], again, forgets))
      throw new Error(`${name} of ${household._id} would change by moving.`)
    await storeRows(db, household._id, [], rows)
  }
  await db.patch('households', household._id, {
    movedParts: [...(household.movedParts ?? []), ...left],
  })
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
  for (const row of rows)
    if (PART_NAMES.some((name) => isOf(name)(row)))
      await db.delete('activities', row._id)
}
