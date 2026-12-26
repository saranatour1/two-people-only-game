import type { GenericValidator } from 'convex/values'
import { ROWS } from '../rows/index.ts'

export const TABLES = {
  activities: 'kind',
  levels: 'name',
  items: 'place',
  notes: 'topic',
  coordinates: 'thing',
} as const
export type TableName = keyof typeof TABLES
export type Row = Record<string, any>
export type Placed = { table: TableName; row: Row }

type Fields = Record<string, any>
type Way = 'value' | 'nullable' | 'flag' | 'person' | 'list'
type Home = {
  field: string
  table: TableName
  name: string
  column: string
  way: Way
  isNeeded: boolean
}
type Plan = {
  kind: string
  homes: Array<Home>
  hasPosition: boolean
  hasPeople: boolean
  isSpread: boolean
}

const LONGEST_LIST = 1000
const AXES: Record<string, [string, string]> = {
  x: ['', 'x'],
  z: ['', 'z'],
  turn: ['', 'turn'],
  fromX: ['.from', 'x'],
  fromZ: ['.from', 'z'],
  nearX: ['.near', 'x'],
  nearZ: ['.near', 'z'],
}
const TIMES: Record<string, string> = {
  startedAt: 'startedAt',
  happenedAt: 'startedAt',
  endsAt: 'endsAt',
  nextAt: 'endsAt',
  answerAt: 'endsAt',
  readyAt: 'endsAt',
  checkAt: 'endsAt',
}

function typeOf(validator: any): string {
  const { kind, members, tableName } = validator
  if (kind === 'id') return tableName === 'users' ? 'user' : 'string'
  if (kind === 'literal') return typeof validator.value
  if (kind !== 'union') return kind
  return typeOf(members.find((one: GenericValidator) => one.kind !== 'null'))
}

const isNullable = ({ kind, members }: any): boolean =>
  kind === 'union' && members.some((one: any) => one.kind === 'null')

const wordFor = (field: string) =>
  field
    .replace(/^(is|has)(?=[A-Z])/, '')
    .replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)
    .trim()

function planFor(kind: string, fields: Fields): Plan {
  const homes: Array<Home> = []
  const taken = new Set<string>()
  const take = (...columns: Array<string>) => {
    const free = columns.find((column) => !taken.has(column))
    if (free) taken.add(free)
    return free
  }
  const place = (field: string): Omit<Home, 'field' | 'isNeeded'> => {
    const type = typeOf(fields[field])
    const own = `${kind}.${field}`
    const activity = (column: string | undefined, spare: string, way: Way) => ({
      table: 'activities' as const,
      name: column ? kind : own,
      column: column ?? spare,
      way,
    })
    if (type === 'array') {
      const inside = typeOf(fields[field].element)
      if (inside === 'number' || inside === 'float64')
        return { table: 'levels', name: own, column: 'amount', way: 'list' }
      const column = inside === 'user' ? 'userId' : 'name'
      return { table: 'activities', name: own, column, way: 'list' }
    }
    const way = isNullable(fields[field]) ? 'nullable' : 'value'
    if (Object.hasOwn(AXES, field)) {
      const [end, column] = AXES[field]
      return { table: 'coordinates', name: kind + end, column, way }
    }
    if (field === 'itemId' || (field === 'count' && 'itemId' in fields))
      return { table: 'items', name: kind, column: field, way }
    if (field.endsWith('ItemId'))
      return { table: 'items', name: own, column: 'itemId', way }
    if (field === 'text')
      return { table: 'notes', name: kind, column: 'text', way }
    if (field === 'happenedAt' && fields.text?.isOptional === 'required')
      return { table: 'notes', name: kind, column: 'writtenAt', way }
    if (Object.hasOwn(TIMES, field))
      return activity(take(TIMES[field]), 'startedAt', way)
    if (type === 'float64' && /(At|Since|From)$/.test(field))
      return activity(undefined, 'startedAt', way)
    if (type === 'float64' || type === 'number')
      return { table: 'levels', name: own, column: 'amount', way }
    if (type === 'boolean') return activity(take('status'), 'status', 'flag')
    if (type === 'user') return activity(undefined, 'userId', 'person')
    return activity(take('name', 'status'), 'name', way)
  }
  for (const [field, { isOptional }] of Object.entries(fields)) {
    if (['userId', 'position', 'measuredAt'].includes(field)) continue
    const isNeeded = isOptional !== 'optional'
    homes.push({ field, isNeeded, ...place(field) })
  }
  if ('measuredAt' in fields) {
    const { name } = homes.find(({ table }) => table === 'levels')!
    homes.push({
      field: 'measuredAt',
      table: 'levels',
      name,
      column: 'measuredAt',
      way: 'value',
      isNeeded: false,
    })
  }
  const rows = new Set(homes.map(({ table, name }) => `${table} ${name}`))
  return {
    kind,
    homes,
    hasPosition: 'position' in fields,
    hasPeople: homes.some(({ column }) => column === 'userId'),
    isSpread: rows.size > 1 || homes.some(({ way }) => way === 'list'),
  }
}

const plans = new Map<string, Array<Plan>>()

function plansOf(part: string): Array<Plan> {
  const kept = plans.get(part)
  if (kept) return kept
  const kinds = Object.entries(ROWS[part as keyof typeof ROWS])
  const made = kinds.map(([name, fields]) => planFor(`${part}.${name}`, fields))
  plans.set(part, made)
  return made
}

export const namesIn = (table: TableName): Array<string> => {
  const all = Object.keys(ROWS).flatMap(plansOf)
  const used = all.flatMap(({ homes }) =>
    homes.filter((home) => home.table === table).map(({ name }) => name),
  )
  const own = table === 'activities' ? all.map(({ kind }) => kind) : []
  return [...new Set([...own, ...used])].sort()
}

export const tablesOf = (part: string): Array<TableName> => [
  ...new Set<TableName>([
    'activities',
    ...plansOf(part).flatMap(({ homes }) => homes.map(({ table }) => table)),
  ]),
]

export const homesOfFacts = (): Array<string> =>
  Object.keys(ROWS)
    .flatMap(plansOf)
    .flatMap(({ kind, homes, isSpread }) =>
      homes.map(({ field, table, name, column, way }) =>
        [
          `${kind}.${field} is ${column} in ${table} ${name}`,
          ...(way === 'value' ? [] : [way]),
          ...(isSpread ? ['spread'] : []),
        ].join(', '),
      ),
    )

export const columnsIn = (
  parts: ReadonlyArray<string>,
): Record<string, Array<string>> => {
  const homes = parts.flatMap(plansOf).flatMap((plan) => plan.homes)
  return Object.fromEntries(
    Object.entries(TABLES).map(([table, name]) => [
      table,
      [
        ...new Set([
          ...[name, 'userId'],
          ...(table === 'coordinates' ? [] : ['position']),
          ...homes
            .filter((home) => home.table === table)
            .map(({ column }) => column),
        ]),
      ].sort(),
    ]),
  )
}

const NARROW = [
  ...['_id', '_creationTime', 'householdId', 'userId', 'kind', 'position'],
  ...['name', 'status', 'startedAt', 'endsAt'],
]

export const isWide = ({ table, row }: Placed): boolean =>
  table === 'activities' &&
  Object.keys(row).some((column) => !NARROW.includes(column))

export function inTheirOrder(rows: ReadonlyArray<Row>): Array<Row> {
  const seen = new Map<string, number>()
  return rows.map((row) => {
    const { thing, userId } = row
    const plan = plansOf(thing.split('.')[0]).find(({ homes }) =>
      homes.some(
        ({ table, name }) => table === 'coordinates' && name === thing,
      ),
    )
    const key = `${thing} ${userId}`
    const at = seen.get(key) ?? 0
    seen.set(key, at + 1)
    return plan?.hasPosition || at > 0 ? { ...row, position: at } : row
  })
}

const written = (way: Way, field: string, value: any) =>
  way === 'flag'
    ? `${value ? '' : 'not '}${wordFor(field)}`
    : way === 'nullable'
      ? (value ?? '')
      : value

const read = (way: Way, value: any) =>
  way === 'flag'
    ? !value.startsWith('not ')
    : way === 'nullable' && value === ''
      ? null
      : value

function splitOne(
  { kind, homes, hasPosition, hasPeople, isSpread }: Plan,
  row: Row,
  at: number,
): Array<Placed> {
  const { userId } = row
  const position = hasPosition || (isSpread && at > 0) ? at : undefined
  const shared: Row = { userId, position }
  const placed = new Map<string, Placed>()
  const rowAt = (table: TableName, name: string) => {
    const key = `${table} ${name}`
    const found = placed.get(key)
    if (found) return found.row
    const made: Placed = { table, row: { [TABLES[table]]: name, ...shared } }
    placed.set(key, made)
    return made.row
  }
  if (hasPeople) rowAt('activities', kind)
  const lists: Array<Placed> = []
  for (const { field, table, name, column, way, isNeeded } of homes) {
    const value = row[field]
    if (value === undefined) continue
    if (way === 'list') {
      const all: Array<unknown> =
        value.length === 0 && !isNeeded ? [undefined] : value
      const rows = all.map((one, place) => ({
        [TABLES[table]]: name,
        userId,
        position: at * LONGEST_LIST + place,
        [column]: one,
      }))
      lists.push(...rows.map((one) => ({ table, row: one })))
    } else rowAt(table, name)[column] = written(way, field, value)
  }
  if (placed.size === 0) rowAt('activities', kind)
  return [...placed.values(), ...lists]
}

export function split(part: string, rows: ReadonlyArray<Row>): Array<Placed> {
  return plansOf(part).flatMap((plan) => {
    const seen = new Map<unknown, number>()
    return rows
      .filter(({ kind }) => kind === plan.kind)
      .flatMap((row) => {
        const owner = plan.hasPeople ? undefined : row.userId
        const count = seen.get(owner) ?? 0
        seen.set(owner, count + 1)
        return splitOne(plan, row, plan.hasPosition ? row.position : count)
      })
  })
}

function joinOne(plan: Plan, found: ReadonlyArray<Placed>, at: number): Row {
  const { kind, homes, hasPosition, hasPeople } = plan
  const base = found.find(
    ({ table, row }) => table === 'activities' && row.kind === kind,
  )
  const { userId } = (hasPeople ? base : found[0])?.row ?? {}
  const joined: Row = { kind }
  if (userId !== undefined) joined.userId = userId
  if (hasPosition) joined.position = at
  for (const { field, table, name, column, way, isNeeded } of homes) {
    const own = found.filter(
      (one) => one.table === table && one.row[TABLES[table]] === name,
    )
    if (way === 'list') {
      if (own.length === 0 && !isNeeded) continue
      joined[field] = own
        .sort((one, other) => one.row.position - other.row.position)
        .flatMap(({ row }) => row[column] ?? [])
    } else {
      const value = own[0]?.row[column]
      if (value !== undefined) joined[field] = read(way, value)
    }
  }
  return joined
}

export function join(part: string, placed: ReadonlyArray<Placed>): Array<Row> {
  return plansOf(part).flatMap((plan) => {
    const names = new Map(
      plan.homes.map(({ table, name, way }) => [`${table} ${name}`, way]),
    )
    names.set(`activities ${plan.kind}`, 'value')
    const groups = new Map<string, { at: number; found: Array<Placed> }>()
    placed.forEach((one, place) => {
      const { table, row } = one
      const way = names.get(`${table} ${row[TABLES[table]]}`)
      if (!way) return
      const { position = 0, userId } = row
      const at = way === 'list' ? Math.floor(position / LONGEST_LIST) : position
      const isAlone = !plan.isSpread && !plan.hasPosition
      const owner = plan.hasPeople ? '' : userId
      const key = isAlone ? `${place}` : `${owner ?? ''}/${at}`
      const group = groups.get(key) ?? { at, found: [] as Array<Placed> }
      group.found.push(one)
      groups.set(key, group)
    })
    return [...groups.values()].map(({ at, found }) => joinOne(plan, found, at))
  })
}
